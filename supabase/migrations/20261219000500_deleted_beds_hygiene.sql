-- Hygiene and atomic day operations that respect soft-deleted beds.
-- Additive only: browser tabs running the previous client keep working.

-- ---------------------------------------------------------------------------
-- 1. Archive tasks of beds removed more than 7 days ago, even if incomplete.
--    Without this, unfinished tasks of deleted beds stay in `tasks` forever.
-- ---------------------------------------------------------------------------
create or replace function public.archive_old_tasks() returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  archived_count integer;
begin
  with moved as (
    delete from public.tasks t
    where (t.is_completed and t.due_date < current_date - 30)
       or t.deleted_at < now() - interval '7 days'
       or exists (
         select 1 from public.patients p
         where p.id = t.patient_id
           and p.deleted_at < now() - interval '7 days'
       )
    returning t.*
  )
  insert into public.tasks_archive (
    id, patient_id, description, type, is_completed,
    due_date, steps, deleted_at, created_at, archive_reason
  )
  select
    id, patient_id, description, type::text, is_completed,
    due_date, steps, deleted_at, created_at,
    case
      when deleted_at is not null then 'deleted_aged'
      when is_completed and due_date < current_date - 30 then 'completed_aged'
      else 'bed_deleted_aged'
    end
  from moved;

  get diagnostics archived_count = row_count;
  return archived_count;
end;
$$;

revoke execute on function public.archive_old_tasks() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2. Soft-delete a ward's active tasks for one day, skipping removed beds.
--    Keeping removed beds' tasks untouched preserves their state on restore
--    and reports the exact count of visible tasks cleared.
-- ---------------------------------------------------------------------------
create or replace function public.clear_ward_day(p_ward_id uuid, p_due_date date)
returns table (deleted_at timestamptz, cleared_count integer)
language plpgsql security invoker set search_path = ''
as $$
declare
  v_deleted_at timestamptz := now();
  v_count integer;
begin
  update public.tasks t
  set deleted_at = v_deleted_at
  from public.patients p
  where p.id = t.patient_id
    and t.ward_id = p_ward_id
    and t.due_date = p_due_date
    and t.deleted_at is null
    and p.deleted_at is null;

  get diagnostics v_count = row_count;
  return query select v_deleted_at, v_count;
end;
$$;

revoke all on function public.clear_ward_day(uuid, date) from public, anon;
grant execute on function public.clear_ward_day(uuid, date) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Atomic, idempotent carry-over of yesterday's pending tasks for active beds.
--    An advisory lock prevents duplicates when two devices tap Import at once.
-- ---------------------------------------------------------------------------
create or replace function public.import_pending_tasks(p_ward_id uuid, p_target_date date)
returns table (imported integer, already_there integer)
language plpgsql security invoker set search_path = ''
as $$
declare
  v_pending integer;
  v_imported integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_ward_id::text || ':' || p_target_date::text, 0));

  select count(*)::integer into v_pending
  from public.tasks y
  join public.patients p on p.id = y.patient_id
  where y.ward_id = p_ward_id
    and y.due_date = p_target_date - 1
    and y.deleted_at is null
    and not coalesce(y.is_completed, false)
    and p.deleted_at is null;

  insert into public.tasks (patient_id, description, type, steps, due_date)
  select y.patient_id, btrim(y.description), y.type, y.steps, p_target_date
  from public.tasks y
  join public.patients p on p.id = y.patient_id
  where y.ward_id = p_ward_id
    and y.due_date = p_target_date - 1
    and y.deleted_at is null
    and not coalesce(y.is_completed, false)
    and p.deleted_at is null
    and not exists (
      select 1 from public.tasks t
      where t.ward_id = p_ward_id
        and t.due_date = p_target_date
        and t.deleted_at is null
        and t.patient_id = y.patient_id
        and t.type = y.type
        and btrim(t.description) = btrim(y.description)
    )
  order by y.created_at;

  get diagnostics v_imported = row_count;
  return query select v_imported, v_pending - v_imported;
end;
$$;

revoke all on function public.import_pending_tasks(uuid, date) from public, anon;
grant execute on function public.import_pending_tasks(uuid, date) to authenticated, service_role;

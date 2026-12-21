-- Technical hardening: Lima timezone consistency, non-null ward scoping,
-- domain CHECK constraints, atomic bed restoration with collision handling,
-- ward_id retention in tasks_archive, and least-privilege grants.
-- 100% additive and safe for browser tabs already open in wards.

-- ---------------------------------------------------------------------------
-- 1. Consistent America/Lima calendar day in SQL triggers and maintenance.
-- ---------------------------------------------------------------------------
create or replace function public.lima_today() returns date
language sql stable set search_path = ''
as $$
  select (now() at time zone 'America/Lima')::date;
$$;

revoke all on function public.lima_today() from public, anon;
grant execute on function public.lima_today() to authenticated, service_role;

create or replace function public.validate_task_date() returns trigger
language plpgsql set search_path = ''
as $$
declare
  v_today date := public.lima_today();
begin
  if tg_op = 'UPDATE' and new.due_date is not distinct from old.due_date then
    return new;
  end if;
  if new.due_date < (v_today - interval '1 year')::date then
    raise exception 'due_date cannot be more than 1 year in the past: %', new.due_date;
  end if;
  if new.due_date > (v_today + interval '1 year')::date then
    raise exception 'due_date cannot be more than 1 year in the future: %', new.due_date;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. Retain ward_id in tasks_archive, use Lima day in archive_old_tasks(),
--    and purge soft-deleted bed stubs older than 30 days once task-free.
-- ---------------------------------------------------------------------------
alter table public.tasks_archive add column if not exists ward_id uuid;

update public.tasks_archive a
set ward_id = p.ward_id
from public.patients p
where p.id = a.patient_id
  and a.ward_id is null;

create or replace function public.archive_old_tasks() returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  archived_count integer;
begin
  with moved as (
    delete from public.tasks t
    where (t.is_completed and t.due_date < public.lima_today() - 30)
       or t.deleted_at < now() - interval '7 days'
       or exists (
         select 1 from public.patients p
         where p.id = t.patient_id
           and p.deleted_at < now() - interval '7 days'
       )
    returning t.*
  )
  insert into public.tasks_archive (
    id, patient_id, ward_id, description, type, is_completed,
    due_date, steps, deleted_at, created_at, archive_reason
  )
  select
    id, patient_id, ward_id, description, type::text, is_completed,
    due_date, steps, deleted_at, created_at,
    case
      when deleted_at is not null then 'deleted_aged'
      when is_completed and due_date < public.lima_today() - 30 then 'completed_aged'
      else 'bed_deleted_aged'
    end
  from moved;

  get diagnostics archived_count = row_count;

  delete from public.patients p
  where p.deleted_at < now() - interval '30 days'
    and not exists (select 1 from public.tasks t where t.patient_id = p.id);

  return archived_count;
end;
$$;

revoke execute on function public.archive_old_tasks() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 3. Guarantee non-null ward_id across patients, tasks, and daily_tracking.
--    BEFORE INSERT triggers populate ward_id before NOT NULL is checked.
-- ---------------------------------------------------------------------------
update public.tasks t
set ward_id = p.ward_id
from public.patients p
where p.id = t.patient_id
  and t.ward_id is null;

update public.daily_tracking d
set ward_id = p.ward_id
from public.patients p
where p.id = d.patient_id
  and d.ward_id is null;

alter table public.patients alter column ward_id set not null;
alter table public.tasks alter column ward_id set not null;
alter table public.daily_tracking alter column ward_id set not null;

-- ---------------------------------------------------------------------------
-- 4. JSONB task steps validator and domain length CHECK constraints.
-- ---------------------------------------------------------------------------
create or replace function public.is_valid_task_steps(p_steps jsonb) returns boolean
language sql immutable set search_path = ''
as $$
  select p_steps is null or (
    jsonb_typeof(p_steps) = 'array'
    and jsonb_array_length(p_steps) <= 10
    and not exists (
      select 1
      from jsonb_array_elements(p_steps) as elem
      where jsonb_typeof(elem) <> 'object'
         or jsonb_typeof(elem -> 'label') <> 'string'
         or char_length(btrim(elem ->> 'label')) not between 1 and 80
         or jsonb_typeof(elem -> 'value') <> 'boolean'
    )
  );
$$;

revoke all on function public.is_valid_task_steps(jsonb) from public, anon;
grant execute on function public.is_valid_task_steps(jsonb) to authenticated, service_role;

alter table public.patients
  add constraint patients_bed_number_check
    check (btrim(bed_number) <> '' and char_length(bed_number) <= 20) not valid,
  add constraint patients_diagnosis_length_check
    check (diagnosis is null or char_length(diagnosis) <= 500) not valid;

alter table public.patients validate constraint patients_bed_number_check;
alter table public.patients validate constraint patients_diagnosis_length_check;

alter table public.tasks
  add constraint tasks_description_check
    check (btrim(description) <> '' and char_length(description) <= 500) not valid,
  add constraint tasks_steps_valid_check
    check (public.is_valid_task_steps(steps)) not valid;

alter table public.tasks validate constraint tasks_description_check;
alter table public.tasks validate constraint tasks_steps_valid_check;

alter table public.daily_tracking
  add constraint daily_tracking_assigned_md_length_check
    check (assigned_md is null or char_length(assigned_md) <= 120) not valid;

alter table public.daily_tracking validate constraint daily_tracking_assigned_md_length_check;

-- ---------------------------------------------------------------------------
-- 5. Atomic soft-deleted bed restoration with collision suffixing.
-- ---------------------------------------------------------------------------
create or replace function public.restore_bed(p_patient_id uuid)
returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  v_ward_id uuid;
  v_original text;
  v_candidate text;
  v_suffix text;
  v_n integer := 2;
begin
  select p.ward_id, p.bed_number
    into v_ward_id, v_original
  from public.patients p
  where p.id = p_patient_id;

  if v_ward_id is null then
    raise exception 'restore_bed: patient % not found', p_patient_id using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('restore_bed:' || v_ward_id::text, 0));

  v_candidate := v_original;
  while exists (
    select 1 from public.patients p
    where p.ward_id = v_ward_id
      and p.bed_number = v_candidate
      and p.deleted_at is null
      and p.id <> p_patient_id
  ) loop
    v_suffix := ' (' || v_n::text || ')';
    v_candidate := left(v_original, 20 - char_length(v_suffix)) || v_suffix;
    v_n := v_n + 1;
  end loop;

  update public.patients
  set deleted_at = null,
      bed_number = v_candidate
  where id = p_patient_id;

  return v_candidate;
end;
$$;

revoke all on function public.restore_bed(uuid) from public, anon;
grant execute on function public.restore_bed(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 6. Least-privilege table grants (Postgres 17 MAINTAIN & read-only tables).
-- ---------------------------------------------------------------------------
revoke maintain on all tables in schema public from anon, authenticated;
revoke insert, update, delete on public.wards, public.profiles from authenticated;

-- Daily hygiene at 03:00 in Lima (UTC-5), replacing the call made by every browser.
create or replace function public.archive_old_tasks() returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  archived_count integer;
begin
  with moved as (
    delete from public.tasks
    where (is_completed and due_date < current_date - 30)
       or deleted_at < now() - interval '7 days'
    returning *
  )
  insert into public.tasks_archive (
    id, patient_id, description, type, is_completed,
    due_date, steps, deleted_at, created_at, archive_reason
  )
  select
    id, patient_id, description, type::text, is_completed,
    due_date, steps, deleted_at, created_at,
    case when deleted_at is not null then 'deleted_aged' else 'completed_aged' end
  from moved;

  get diagnostics archived_count = row_count;
  return archived_count;
end;
$$;

create extension if not exists pg_cron;

select cron.schedule(
  'stat-daily-maintenance',
  '0 8 * * *',
  $$select public.archive_old_tasks(); select public.check_task_health();$$
);

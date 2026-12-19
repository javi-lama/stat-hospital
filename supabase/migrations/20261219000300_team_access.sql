-- WIDENS ACCESS: production currently restricts clinical data to one account through
-- the interim_* policies. After this, every signed-in account reads and writes all
-- wards. Safe only while public sign-up stays disabled in Supabase Auth.

drop policy if exists interim_patients   on public.patients;
drop policy if exists interim_tasks      on public.tasks;
drop policy if exists interim_tracking   on public.daily_tracking;
drop policy if exists interim_wards_read on public.wards;

create policy team_read   on public.patients for select to authenticated using (true);
create policy team_insert on public.patients for insert to authenticated with check (true);
create policy team_update on public.patients for update to authenticated using (true) with check (true);

create policy team_read   on public.tasks for select to authenticated using (true);
create policy team_insert on public.tasks for insert to authenticated with check (true);
create policy team_update on public.tasks for update to authenticated using (true) with check (true);

create policy team_read   on public.daily_tracking for select to authenticated using (true);
create policy team_insert on public.daily_tracking for insert to authenticated with check (true);
create policy team_update on public.daily_tracking for update to authenticated using (true) with check (true);

create policy team_read on public.wards for select to authenticated using (true);

drop policy if exists interim_profiles_own on public.profiles;
create policy own_read on public.profiles for select to authenticated using (id = (select auth.uid()));

-- Clinical history is never hard-deleted from a client (there is no delete policy either).
revoke delete on public.patients, public.tasks, public.daily_tracking from authenticated;

-- Anonymous clients get nothing, whatever the default privileges of the project are.
revoke all on all tables in schema public from anon;

-- System tables are for the service role only (already the case in production).
revoke all on public.tasks_archive, public.system_alerts, public.v_system_health, public.daily_clinical_logs
  from authenticated;

-- Maintenance runs on the server (see the next migration), not from browsers.
revoke execute on function public.archive_old_tasks(), public.check_task_health()
  from public, anon, authenticated;

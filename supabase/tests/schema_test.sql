begin;
select plan(27);

insert into public.wards (id, name) values
  ('11111111-1111-1111-1111-111111111111', 'Test A'), ('22222222-2222-2222-2222-222222222222', 'Test B');
insert into public.patients (id, ward_id, bed_number) values
  ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', '1');

-- Access -------------------------------------------------------------------
set local role anon;
select throws_ok('select 1 from public.patients', '42501', null, 'anon cannot read patients');
select throws_ok('select 1 from public.tasks', '42501', null, 'anon cannot read tasks');
select throws_ok('select 1 from public.daily_tracking', '42501', null, 'anon cannot read tracking');
select throws_ok('select 1 from public.wards', '42501', null, 'anon cannot read wards');
select throws_ok('select public.archive_old_tasks()', '42501', null, 'anon cannot run maintenance');

set local role authenticated;
select isnt_empty('select 1 from public.patients', 'team can read patients');
select isnt_empty('select 1 from public.wards', 'team can read wards');
select throws_ok('select 1 from public.tasks_archive', '42501', null, 'archive is closed to clients');
select throws_ok('select 1 from public.system_alerts', '42501', null, 'alerts are closed to clients');
select throws_ok('select 1 from public.v_system_health', '42501', null, 'health view is closed to clients');
select throws_ok('select public.archive_old_tasks()', '42501', null, 'team cannot run maintenance');
select throws_ok('delete from public.patients', '42501', null, 'clients cannot hard-delete beds');
select throws_ok('delete from public.tasks', '42501', null, 'clients cannot hard-delete tasks');
select is_empty($$update public.wards set name = 'x' returning 1$$, 'team cannot rename wards');
select is_empty($$update public.profiles set role = 'attending' returning 1$$, 'nobody can change their own role');

-- Task triggers, as a client would hit them --------------------------------
select lives_ok($$insert into public.tasks (id, patient_id, description, type, due_date) values
  ('44444444-4444-4444-4444-444444444444', '33333333-3333-3333-3333-333333333333', '[Consult] IC a Cardio', 'admin', current_date)$$,
  'a previous client can still create tagged tasks');
select results_eq($$select type::text, description, ward_id from public.tasks where id = '44444444-4444-4444-4444-444444444444'$$,
  $$values ('consult', 'IC a Cardio', '11111111-1111-1111-1111-111111111111'::uuid)$$,
  'tag becomes a native type and ward_id comes from the patient');
update public.tasks set ward_id = '22222222-2222-2222-2222-222222222222' where id = '44444444-4444-4444-4444-444444444444';
select is((select ward_id from public.tasks where id = '44444444-4444-4444-4444-444444444444'),
  '11111111-1111-1111-1111-111111111111'::uuid, 'ward_id cannot be spoofed');
update public.patients set ward_id = '22222222-2222-2222-2222-222222222222' where id = '33333333-3333-3333-3333-333333333333';
select is((select ward_id from public.tasks where id = '44444444-4444-4444-4444-444444444444'),
  '22222222-2222-2222-2222-222222222222'::uuid, 'tasks follow a patient to another ward');

-- Beds -----------------------------------------------------------------------
select throws_ok($$insert into public.patients (ward_id, bed_number) values ('22222222-2222-2222-2222-222222222222', '1')$$,
  '23505', null, 'bed number is unique among active beds of a ward');
select lives_ok($$insert into public.patients (ward_id, bed_number) values ('11111111-1111-1111-1111-111111111111', '1')$$,
  'two wards can share a bed number');
update public.patients set deleted_at = now() where id = '33333333-3333-3333-3333-333333333333';
select lives_ok($$insert into public.patients (ward_id, bed_number) values ('22222222-2222-2222-2222-222222222222', '1')$$,
  'the number of a removed bed can be reused');

-- Dates and maintenance ------------------------------------------------------
reset role;
select throws_ok($$insert into public.tasks (patient_id, description, due_date)
  values ('33333333-3333-3333-3333-333333333333', 'old', current_date - 400)$$, 'P0001', null, 'dates over a year old are rejected');
alter table public.tasks disable trigger trg_validate_task_date;
insert into public.tasks (id, patient_id, description, due_date, is_completed) values
  ('55555555-5555-5555-5555-555555555555', '33333333-3333-3333-3333-333333333333', 'very old', current_date - 400, false),
  ('66666666-6666-6666-6666-666666666666', '33333333-3333-3333-3333-333333333333', 'old done', current_date - 31, true),
  ('77777777-7777-7777-7777-777777777777', '33333333-3333-3333-3333-333333333333', 'recent done', current_date - 30, true);
alter table public.tasks enable trigger trg_validate_task_date;
select lives_ok($$update public.tasks set deleted_at = now() where id = '55555555-5555-5555-5555-555555555555'$$,
  'a task over a year old can still be soft-deleted');
select is(public.archive_old_tasks(), 1, 'archives only completed tasks past 30 days');
select is((select archive_reason from public.tasks_archive where id = '66666666-6666-6666-6666-666666666666'),
  'completed_aged', 'archived row is kept');
select is((select count(*)::int from cron.job where jobname = 'stat-daily-maintenance'), 1, 'maintenance is scheduled once');

select * from finish();
rollback;

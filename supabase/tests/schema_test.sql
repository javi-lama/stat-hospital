begin;
select plan(56);

insert into public.wards (id, name) values
  ('11111111-1111-1111-1111-111111111111', 'Test A'),
  ('22222222-2222-2222-2222-222222222222', 'Test B');
insert into public.patients (id, ward_id, bed_number) values
  ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', '1'),
  ('33333333-3333-3333-3333-333333333334', '11111111-1111-1111-1111-111111111111', '2');

-- Access: anon --------------------------------------------------------------
set local role anon;
select throws_ok('select 1 from public.patients', '42501', null, 'anon cannot read patients');
select throws_ok('select 1 from public.tasks', '42501', null, 'anon cannot read tasks');
select throws_ok('select 1 from public.daily_tracking', '42501', null, 'anon cannot read tracking');
select throws_ok('select 1 from public.wards', '42501', null, 'anon cannot read wards');
select throws_ok('select 1 from public.profiles', '42501', null, 'anon cannot read profiles');
select throws_ok('select 1 from public.tasks_archive', '42501', null, 'anon cannot read archive');
select throws_ok('select 1 from public.system_alerts', '42501', null, 'anon cannot read alerts');
select throws_ok('select 1 from public.daily_clinical_logs', '42501', null, 'anon cannot read legacy logs');
select throws_ok('select public.archive_old_tasks()', '42501', null, 'anon cannot run archive');
select throws_ok('select public.check_task_health()', '42501', null, 'anon cannot run health check');
select throws_ok($$select * from public.clear_ward_day('11111111-1111-1111-1111-111111111111', current_date)$$,
  '42501', null, 'anon cannot clear a ward day');
select throws_ok($$select * from public.import_pending_tasks('11111111-1111-1111-1111-111111111111', current_date)$$,
  '42501', null, 'anon cannot import tasks');

-- Access: authenticated -----------------------------------------------------
set local role authenticated;
select isnt_empty('select 1 from public.patients', 'team can read patients');
select isnt_empty('select 1 from public.wards', 'team can read wards');
select throws_ok('select 1 from public.tasks_archive', '42501', null, 'archive is closed to clients');
select throws_ok('select 1 from public.system_alerts', '42501', null, 'alerts are closed to clients');
select throws_ok('select 1 from public.v_system_health', '42501', null, 'health view is closed to clients');
select throws_ok('select 1 from public.daily_clinical_logs', '42501', null, 'legacy logs are closed to clients');
select throws_ok('select public.archive_old_tasks()', '42501', null, 'team cannot run archive');
select throws_ok('select public.check_task_health()', '42501', null, 'team cannot run health check');
select throws_ok('delete from public.patients', '42501', null, 'clients cannot hard-delete beds');
select throws_ok('delete from public.tasks', '42501', null, 'clients cannot hard-delete tasks');
select throws_ok('delete from public.daily_tracking', '42501', null, 'clients cannot hard-delete tracking');
select throws_ok($$insert into public.wards (name) values ('Rogue')$$, '42501', null, 'team cannot create wards');
select is_empty($$update public.wards set name = 'x' returning 1$$, 'team cannot rename wards');
select is_empty($$update public.profiles set role = 'attending' returning 1$$, 'nobody can change their own role');

-- Task triggers & legacy tag normalization ----------------------------------
select lives_ok($$insert into public.tasks (id, patient_id, description, type, due_date) values
  ('44444444-4444-4444-4444-444444444444', '33333333-3333-3333-3333-333333333333', '[Consult] IC a Cardio', 'admin', current_date)$$,
  'a previous client can still create tagged tasks');
select results_eq($$select type::text, description, ward_id from public.tasks where id = '44444444-4444-4444-4444-444444444444'$$,
  $$values ('consult', 'IC a Cardio', '11111111-1111-1111-1111-111111111111'::uuid)$$,
  'tag becomes a native type and ward_id comes from the patient');

select lives_ok($$insert into public.tasks (id, patient_id, description, type, due_date) values
  ('44444444-4444-4444-4444-444444444445', '33333333-3333-3333-3333-333333333333', '[URGENTE] AGA', 'lab', current_date)$$,
  'clinical brackets that are not legacy tags are accepted');
select results_eq($$select type::text, description from public.tasks where id = '44444444-4444-4444-4444-444444444445'$$,
  $$values ('lab', '[URGENTE] AGA')$$,
  'non-legacy bracket prefix is preserved verbatim');

update public.tasks set description = '[Supervision] Revisar curva febril' where id = '44444444-4444-4444-4444-444444444445';
select results_eq($$select type::text, description from public.tasks where id = '44444444-4444-4444-4444-444444444445'$$,
  $$values ('supervision', 'Revisar curva febril')$$,
  'updating description with a legacy tag also normalizes type');

update public.tasks set ward_id = '22222222-2222-2222-2222-222222222222' where id = '44444444-4444-4444-4444-444444444444';
select is((select ward_id from public.tasks where id = '44444444-4444-4444-4444-444444444444'),
  '11111111-1111-1111-1111-111111111111'::uuid, 'task ward_id cannot be spoofed');

-- Daily tracking triggers & partial upsert ----------------------------------
insert into public.daily_tracking (id, patient_id, tracking_date, bh_done, assigned_md, ward_id)
values ('88888888-8888-8888-8888-888888888888', '33333333-3333-3333-3333-333333333333', current_date, true, 'Dra. Sol', '22222222-2222-2222-2222-222222222222');
select is((select ward_id from public.daily_tracking where id = '88888888-8888-8888-8888-888888888888'),
  '11111111-1111-1111-1111-111111111111'::uuid, 'daily_tracking ward_id cannot be spoofed on insert');

insert into public.daily_tracking (patient_id, tracking_date, evos_done)
values ('33333333-3333-3333-3333-333333333333', current_date, true)
on conflict (patient_id, tracking_date) do update set evos_done = excluded.evos_done;
select results_eq(
  $$select evos_done, bh_done, assigned_md from public.daily_tracking where id = '88888888-8888-8888-8888-888888888888'$$,
  $$values (true, true, 'Dra. Sol')$$,
  'partial upsert updates one tracking column without wiping the others');

-- Patient ward propagation to both tasks and tracking -----------------------
update public.patients set ward_id = '22222222-2222-2222-2222-222222222222' where id = '33333333-3333-3333-3333-333333333333';
select is((select ward_id from public.tasks where id = '44444444-4444-4444-4444-444444444444'),
  '22222222-2222-2222-2222-222222222222'::uuid, 'tasks follow a patient to another ward');
select is((select ward_id from public.daily_tracking where id = '88888888-8888-8888-8888-888888888888'),
  '22222222-2222-2222-2222-222222222222'::uuid, 'daily_tracking follows a patient to another ward');

-- Beds & restore collision --------------------------------------------------
select throws_ok($$insert into public.patients (ward_id, bed_number) values ('22222222-2222-2222-2222-222222222222', '1')$$,
  '23505', null, 'bed number is unique among active beds of a ward');
select lives_ok($$insert into public.patients (ward_id, bed_number) values ('11111111-1111-1111-1111-111111111111', '1')$$,
  'two wards can share a bed number');
update public.patients set deleted_at = now() where id = '33333333-3333-3333-3333-333333333333';
select lives_ok($$insert into public.patients (id, ward_id, bed_number) values
  ('33333333-3333-3333-3333-333333333335', '22222222-2222-2222-2222-222222222222', '1')$$,
  'the number of a removed bed can be reused');
select throws_ok($$update public.patients set deleted_at = null where id = '33333333-3333-3333-3333-333333333333'$$,
  '23505', null, 'restoring a removed bed fails with 23505 if its number was reused');

-- clear_ward_day and import_pending_tasks with soft-deleted beds ------------
-- In Ward A (11111111...), Bed 2 (3333...3334) is active; let's also add a removed bed with tasks.
insert into public.patients (id, ward_id, bed_number, deleted_at) values
  ('33333333-3333-3333-3333-333333333336', '11111111-1111-1111-1111-111111111111', '99', now());
insert into public.tasks (id, patient_id, description, type, due_date, is_completed) values
  ('99999999-9999-9999-9999-999999999991', '33333333-3333-3333-3333-333333333334', 'Eco renal', 'imaging', current_date - 1, false),
  ('99999999-9999-9999-9999-999999999992', '33333333-3333-3333-3333-333333333334', 'Hemocultivo', 'lab', current_date - 1, false),
  ('99999999-9999-9999-9999-999999999993', '33333333-3333-3333-3333-333333333334', 'Ya hecha', 'lab', current_date - 1, true),
  ('99999999-9999-9999-9999-999999999994', '33333333-3333-3333-3333-333333333336', 'De cama borrada ayer', 'lab', current_date - 1, false),
  ('99999999-9999-9999-9999-999999999995', '33333333-3333-3333-3333-333333333334', 'Hemocultivo', 'lab', current_date, false),
  ('99999999-9999-9999-9999-999999999996', '33333333-3333-3333-3333-333333333336', 'De cama borrada hoy', 'lab', current_date, false);

select results_eq(
  $$select imported, already_there from public.import_pending_tasks('11111111-1111-1111-1111-111111111111', current_date)$$,
  $$values (1, 1)$$,
  'import_pending_tasks copies missing pending tasks of active beds only');

select results_eq(
  $$select imported, already_there from public.import_pending_tasks('11111111-1111-1111-1111-111111111111', current_date)$$,
  $$values (0, 2)$$,
  'import_pending_tasks is idempotent on repeated calls');

select is(
  (select cleared_count from public.clear_ward_day('11111111-1111-1111-1111-111111111111', current_date)),
  2,
  'clear_ward_day clears only active tasks of active beds');

select is(
  (select deleted_at is null from public.tasks where id = '99999999-9999-9999-9999-999999999996'),
  true,
  'clear_ward_day leaves tasks of soft-deleted beds untouched');

-- Dates and maintenance -----------------------------------------------------
reset role;
select throws_ok($$insert into public.tasks (patient_id, description, due_date)
  values ('33333333-3333-3333-3333-333333333334', 'old', current_date - 400)$$, 'P0001', null, 'dates over a year old are rejected');
select throws_ok($$insert into public.tasks (patient_id, description, due_date)
  values ('33333333-3333-3333-3333-333333333334', 'far future', current_date + 400)$$, 'P0001', null, 'dates over a year in the future are rejected');
select throws_ok($$update public.tasks set due_date = current_date - 400 where id = '99999999-9999-9999-9999-999999999991'$$,
  'P0001', null, 'moving an existing task past 1 year is rejected');
insert into public.tasks (id, patient_id, description) values
  ('99999999-9999-9999-9999-999999999997', '33333333-3333-3333-3333-333333333334', 'Default Lima date');
select is((select due_date from public.tasks where id = '99999999-9999-9999-9999-999999999997'),
  (now() at time zone 'America/Lima')::date, 'omitting due_date defaults to Lima calendar day, not UTC');

-- Isolate archive tests from tasks inserted earlier in this file.
delete from public.tasks;
insert into public.patients (id, ward_id, bed_number, deleted_at) values
  ('33333333-3333-3333-3333-333333333337', '11111111-1111-1111-1111-111111111111', '98', now() - interval '8 days');

alter table public.tasks disable trigger trg_validate_task_date;
insert into public.tasks (id, patient_id, description, due_date, is_completed, deleted_at) values
  ('55555555-5555-5555-5555-555555555555', '33333333-3333-3333-3333-333333333334', 'very old active', current_date - 400, false, null),
  ('66666666-6666-6666-6666-666666666666', '33333333-3333-3333-3333-333333333334', 'old done', current_date - 31, true, null),
  ('77777777-7777-7777-7777-777777777777', '33333333-3333-3333-3333-333333333334', 'recent done', current_date - 30, true, null),
  ('77777777-7777-7777-7777-777777777778', '33333333-3333-3333-3333-333333333334', 'deleted 8d ago', current_date, false, now() - interval '8 days'),
  ('77777777-7777-7777-7777-777777777779', '33333333-3333-3333-3333-333333333334', 'deleted 6d ago', current_date, false, now() - interval '6 days'),
  ('77777777-7777-7777-7777-777777777780', '33333333-3333-3333-3333-333333333337', 'orphan on 8d deleted bed', current_date - 10, false, null),
  ('77777777-7777-7777-7777-777777777781', '33333333-3333-3333-3333-333333333336', 'on freshly deleted bed', current_date, false, null);
alter table public.tasks enable trigger trg_validate_task_date;

select lives_ok($$update public.tasks set description = 'edited old' where id = '55555555-5555-5555-5555-555555555555'$$,
  'a task over a year old can still be edited when due_date is unchanged');
select lives_ok($$update public.tasks set deleted_at = now() where id = '55555555-5555-5555-5555-555555555555'$$,
  'a task over a year old can still be soft-deleted');

select is(public.archive_old_tasks(), 3, 'archives completed >30d, deleted >7d, and tasks on beds deleted >7d');
select is((select archive_reason from public.tasks_archive where id = '66666666-6666-6666-6666-666666666666'),
  'completed_aged', 'records completed_aged reason');
select is((select archive_reason from public.tasks_archive where id = '77777777-7777-7777-7777-777777777778'),
  'deleted_aged', 'records deleted_aged reason');
select is((select archive_reason from public.tasks_archive where id = '77777777-7777-7777-7777-777777777780'),
  'bed_deleted_aged', 'records bed_deleted_aged reason for orphaned task on old deleted bed');
select is((select count(*)::int from public.tasks where id = '77777777-7777-7777-7777-777777777781'),
  1, 'keeps tasks of recently deleted beds so undo/restore stays intact');
select is((select count(*)::int from cron.job where jobname = 'stat-daily-maintenance'), 1, 'maintenance is scheduled once');

select * from finish();
rollback;

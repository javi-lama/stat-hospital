-- Local development data. Synthetic: no real patients. Loaded by `supabase db reset`.
-- Sign in with medico1@stat.test or medico2@stat.test, password: stat-local-dev

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change, email_change_token_new
)
select
  '00000000-0000-0000-0000-000000000000', u.id, 'authenticated', 'authenticated', u.email,
  extensions.crypt('stat-local-dev', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', ''
from (values
  ('a0000000-0000-0000-0000-000000000001'::uuid, 'medico1@stat.test'),
  ('a0000000-0000-0000-0000-000000000002'::uuid, 'medico2@stat.test')
) as u(id, email);

insert into auth.identities (id, user_id, provider_id, provider, identity_data, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text, 'email', jsonb_build_object('sub', id::text, 'email', email), now(), now(), now()
from auth.users;

insert into public.wards (id, name) values
  ('b0000000-0000-0000-0000-000000000001', 'Medicina Interna'),
  ('b0000000-0000-0000-0000-000000000002', 'Cirugía General');

-- Bed 87 exists in both wards on purpose.
insert into public.patients (ward_id, bed_number, diagnosis, status) values
  ('b0000000-0000-0000-0000-000000000001', '87',  'Neumonía NAC III',          'stable'),
  ('b0000000-0000-0000-0000-000000000001', '88',  'ICC descompensada',         'critical'),
  ('b0000000-0000-0000-0000-000000000001', '89',  'ACV isquémico',             'stable'),
  ('b0000000-0000-0000-0000-000000000001', '92',  'Celulitis MID',             'discharge_ready'),
  ('b0000000-0000-0000-0000-000000000001', '95',  'Cetoacidosis diabética',    'stable'),
  ('b0000000-0000-0000-0000-000000000001', '100', 'Sepsis foco urinario',      'stable'),
  ('b0000000-0000-0000-0000-000000000002', '87',  'Apendicectomía PO1',        'stable'),
  ('b0000000-0000-0000-0000-000000000002', 'UCI-1', 'Pancreatitis aguda',      'critical');

with today as (select (now() at time zone 'America/Lima')::date as d),
three(steps) as (values ('[{"label":"Ordenado","value":false},{"label":"Hecho","value":false},{"label":"Revisado","value":false}]'::jsonb)),
one(steps) as (values ('[{"label":"Hecho","value":false}]'::jsonb))
insert into public.tasks (patient_id, description, type, due_date, steps)
select p.id, t.description, t.type::public.task_type, today.d + t.day_offset,
       case t.n when 3 then three.steps when 1 then one.steps end
from today, three, one, (values
  ('b0000000-0000-0000-0000-000000000001'::uuid, '87',  'Rx de tórax control',          'imaging',     0, 3),
  ('b0000000-0000-0000-0000-000000000001', '87',  'Hemograma y PCR',              'lab',         0, 3),
  ('b0000000-0000-0000-0000-000000000001', '88',  'Dosar Pro-BNP',                'lab',         0, 3),
  ('b0000000-0000-0000-0000-000000000001', '88',  'IC a Cardiología',             'consult',     0, 1),
  ('b0000000-0000-0000-0000-000000000001', '89',  'TEM cerebral control',         'imaging',     0, 3),
  ('b0000000-0000-0000-0000-000000000001', '92',  'Completar epicrisis',          'paperwork',   0, 1),
  ('b0000000-0000-0000-0000-000000000001', '95',  'AGA y electrolitos',           'lab',         0, 3),
  ('b0000000-0000-0000-0000-000000000001', '100', 'Colocar vía periférica',       'procedure',   0, 1),
  ('b0000000-0000-0000-0000-000000000001', '100', 'Tarea antigua sin pasos',      'admin',       0, 0),
  ('b0000000-0000-0000-0000-000000000001', '87',  'Cultivo de esputo',            'lab',        -1, 3),
  ('b0000000-0000-0000-0000-000000000001', '88',  'Ecocardiograma',               'imaging',    -1, 3),
  ('b0000000-0000-0000-0000-000000000002', '87',  'Curación de herida',           'procedure',   0, 1),
  ('b0000000-0000-0000-0000-000000000002', 'UCI-1', 'Amilasa y lipasa',           'lab',         0, 3)
) as t(ward_id, bed, description, type, day_offset, n)
join public.patients p on p.ward_id = t.ward_id and p.bed_number = t.bed;

-- ---------------------------------------------------------------------------
-- 1. Date validation: only when the date actually changes.
--    It used to block every update (even a soft delete) on tasks over a year old.
--    Goes first: the backfills below update old rows.
-- ---------------------------------------------------------------------------
create or replace function public.validate_task_date() returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and new.due_date is not distinct from old.due_date then
    return new;
  end if;
  if new.due_date < current_date - interval '1 year' then
    raise exception 'due_date cannot be more than 1 year in the past: %', new.due_date;
  end if;
  if new.due_date > current_date + interval '1 year' then
    raise exception 'due_date cannot be more than 1 year in the future: %', new.due_date;
  end if;
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- 2. tasks.due_date: timestamptz -> date, same column name.
--    The client sends 'YYYY-MM-DD', stored as midnight UTC, so the calendar day
--    must be read back in UTC. Converting with 'America/Lima' would move every
--    task one day earlier. Only created_at is a real instant, hence Lima there.
-- ---------------------------------------------------------------------------
alter table public.tasks
  alter column due_date type date
    using coalesce((due_date at time zone 'UTC')::date, (created_at at time zone 'America/Lima')::date);
alter table public.tasks
  alter column due_date set default (now() at time zone 'America/Lima')::date,
  alter column due_date set not null;

alter table public.tasks_archive
  alter column due_date type date using (due_date at time zone 'UTC')::date;

-- ---------------------------------------------------------------------------
-- 3. ward_id on tasks and daily_tracking, always derived from the patient.
--    Lets queries and Realtime filter by ward on the server.
--    No second foreign key to patients: it would make the embedded join used by
--    already-open clients ambiguous.
-- ---------------------------------------------------------------------------
alter table public.tasks          add column ward_id uuid references public.wards(id);
alter table public.daily_tracking add column ward_id uuid references public.wards(id);

create function public.set_ward_from_patient() returns trigger
language plpgsql set search_path = ''
as $$
begin
  select p.ward_id into new.ward_id from public.patients p where p.id = new.patient_id;
  return new;
end;
$$;

create trigger tasks_set_ward
  before insert or update of patient_id, ward_id on public.tasks
  for each row execute function public.set_ward_from_patient();
create trigger daily_tracking_set_ward
  before insert or update of patient_id, ward_id on public.daily_tracking
  for each row execute function public.set_ward_from_patient();

create function public.propagate_patient_ward() returns trigger
language plpgsql set search_path = ''
as $$
begin
  update public.tasks          set ward_id = new.ward_id where patient_id = new.id;
  update public.daily_tracking set ward_id = new.ward_id where patient_id = new.id;
  return null;
end;
$$;

create trigger patients_propagate_ward
  after update of ward_id on public.patients
  for each row when (old.ward_id is distinct from new.ward_id)
  execute function public.propagate_patient_ward();

update public.tasks t          set ward_id = p.ward_id from public.patients p where p.id = t.patient_id;
update public.daily_tracking d set ward_id = p.ward_id from public.patients p where p.id = d.patient_id;

-- ---------------------------------------------------------------------------
-- 4. Native task types instead of '[Consult] ' style prefixes in the text.
--    The trigger keeps browser tabs running the previous client working.
-- ---------------------------------------------------------------------------
create function public.normalize_legacy_task_tag() returns trigger
language plpgsql set search_path = ''
as $$
declare
  tag text := substring(new.description from '^\[(Consult|Paperwork|Supervision)\]');
begin
  if tag is not null then
    new.type := lower(tag)::public.task_type;
    new.description := regexp_replace(new.description, '^\[\w+\]\s*', '');
  end if;
  return new;
end;
$$;

create trigger tasks_normalize_legacy_tag
  before insert or update of description on public.tasks
  for each row execute function public.normalize_legacy_task_tag();

update public.tasks set description = description
where description ~ '^\[(Consult|Paperwork|Supervision)\]';

-- ---------------------------------------------------------------------------
-- 5. Beds are soft-deleted. A hard delete cascaded through tasks and tracking.
-- ---------------------------------------------------------------------------
alter table public.patients add column deleted_at timestamptz;
comment on column public.patients.deleted_at is 'Soft delete. NULL = active bed.';

alter table public.patients drop constraint patients_bed_number_ward_unique;
create unique index patients_active_bed_unique
  on public.patients (ward_id, bed_number) where deleted_at is null;

-- ---------------------------------------------------------------------------
-- 6. Indexes for the census and tracking queries.
-- ---------------------------------------------------------------------------
create index tasks_active_by_ward_date on public.tasks (ward_id, due_date) where deleted_at is null;
create index tasks_by_patient on public.tasks (patient_id);
create index daily_tracking_by_ward_date on public.daily_tracking (ward_id, tracking_date);

-- ---------------------------------------------------------------------------
-- 7. Realtime needs the three tables in its publication.
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['patients', 'tasks', 'daily_tracking'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

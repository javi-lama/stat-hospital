-- Atomic clinical shift workflow RPCs: bed discharge + clean reset, undo discharge,
-- atomic bed move/swap, and idempotent previous-day assignee carry-over.
-- 100% additive and safe for open browser tabs.

-- ---------------------------------------------------------------------------
-- 1. Discharge current patient on a bed and immediately open a clean bed
--    with the same bed_number inside one transaction.
-- ---------------------------------------------------------------------------
create or replace function public.discharge_bed(p_patient_id uuid)
returns uuid
language plpgsql security invoker set search_path = ''
as $$
declare
  v_ward_id uuid;
  v_bed_number text;
  v_new_id uuid;
begin
  select p.ward_id into v_ward_id
  from public.patients p
  where p.id = p_patient_id;

  if v_ward_id is null then
    raise exception 'discharge_bed: active patient % not found', p_patient_id using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('ward_beds:' || v_ward_id::text, 0));

  update public.patients
  set deleted_at = now()
  where id = p_patient_id
    and deleted_at is null
  returning bed_number into v_bed_number;

  if v_bed_number is null then
    raise exception 'discharge_bed: active patient % not found', p_patient_id using errcode = 'P0002';
  end if;

  insert into public.patients (ward_id, bed_number, diagnosis, status)
  values (v_ward_id, v_bed_number, '', 'stable')
  returning id into v_new_id;

  return v_new_id;
end;
$$;

revoke all on function public.discharge_bed(uuid) from public, anon;
grant execute on function public.discharge_bed(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Undo a bed discharge safely: remove the replacement bed only if it is
--    still empty of active tasks, then restore the discharged episode.
-- ---------------------------------------------------------------------------
create or replace function public.undo_discharge_bed(p_previous_patient_id uuid, p_new_patient_id uuid)
returns text
language plpgsql security invoker set search_path = ''
as $$
declare
  v_ward_id uuid;
begin
  select p.ward_id into v_ward_id
  from public.patients p
  where p.id = p_previous_patient_id;

  if v_ward_id is null then
    raise exception 'undo_discharge_bed: patient % not found', p_previous_patient_id using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('ward_beds:' || v_ward_id::text, 0));

  update public.patients p
  set deleted_at = now()
  where p.id = p_new_patient_id
    and p.ward_id = v_ward_id
    and p.deleted_at is null
    and not exists (
      select 1 from public.tasks t
      where t.patient_id = p.id
        and t.deleted_at is null
    );

  return public.restore_bed(p_previous_patient_id);
end;
$$;

revoke all on function public.undo_discharge_bed(uuid, uuid) from public, anon;
grant execute on function public.undo_discharge_bed(uuid, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 3. Move a patient to another bed number, or atomically swap with the active
--    patient occupying that bed without colliding with patients_active_bed_unique.
--    Returns true when a swap with another active bed occurred.
-- ---------------------------------------------------------------------------
create or replace function public.move_patient_bed(p_patient_id uuid, p_target_bed_number text)
returns boolean
language plpgsql security invoker set search_path = ''
as $$
declare
  v_target_bed text := btrim(p_target_bed_number);
  v_ward_id uuid;
  v_source_bed text;
  v_target_id uuid;
begin
  if v_target_bed is null or v_target_bed = '' or char_length(v_target_bed) > 20 then
    raise exception 'move_patient_bed: invalid bed number' using errcode = '23514';
  end if;

  select p.ward_id into v_ward_id
  from public.patients p
  where p.id = p_patient_id
    and p.deleted_at is null;

  if v_ward_id is null then
    raise exception 'move_patient_bed: active patient % not found', p_patient_id using errcode = 'P0002';
  end if;

  perform pg_advisory_xact_lock(hashtextextended('ward_beds:' || v_ward_id::text, 0));

  select p.bed_number into v_source_bed
  from public.patients p
  where p.id = p_patient_id
    and p.deleted_at is null;

  if v_source_bed is null then
    raise exception 'move_patient_bed: active patient % not found', p_patient_id using errcode = 'P0002';
  end if;

  if v_source_bed = v_target_bed then
    return false;
  end if;

  select p.id into v_target_id
  from public.patients p
  where p.ward_id = v_ward_id
    and p.bed_number = v_target_bed
    and p.deleted_at is null
    and p.id <> p_patient_id;

  if v_target_id is null then
    update public.patients
    set bed_number = v_target_bed
    where id = p_patient_id;
    return false;
  end if;

  -- Park the target bed temporarily outside the partial unique index to swap cleanly.
  update public.patients set deleted_at = now() where id = v_target_id;
  update public.patients set bed_number = v_target_bed where id = p_patient_id;
  update public.patients set bed_number = v_source_bed, deleted_at = null where id = v_target_id;

  return true;
end;
$$;

revoke all on function public.move_patient_bed(uuid, text) from public, anon;
grant execute on function public.move_patient_bed(uuid, text) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 4. Copy yesterday's non-empty assigned_md to active beds without overwriting
--    today's existing assignees or BH/EVOS completion flags.
-- ---------------------------------------------------------------------------
create or replace function public.import_previous_assignments(p_ward_id uuid, p_target_date date)
returns integer
language plpgsql security invoker set search_path = ''
as $$
declare
  v_imported integer;
begin
  perform pg_advisory_xact_lock(hashtextextended('assign:' || p_ward_id::text || ':' || p_target_date::text, 0));

  insert into public.daily_tracking (patient_id, tracking_date, assigned_md)
  select y.patient_id, p_target_date, btrim(y.assigned_md)
  from public.daily_tracking y
  join public.patients p on p.id = y.patient_id
  where y.ward_id = p_ward_id
    and y.tracking_date = p_target_date - 1
    and p.deleted_at is null
    and y.assigned_md is not null
    and btrim(y.assigned_md) <> ''
  on conflict (patient_id, tracking_date) do update
    set assigned_md = excluded.assigned_md
    where public.daily_tracking.assigned_md is null
       or btrim(public.daily_tracking.assigned_md) = '';

  get diagnostics v_imported = row_count;
  return v_imported;
end;
$$;

revoke all on function public.import_previous_assignments(uuid, date) from public, anon;
grant execute on function public.import_previous_assignments(uuid, date) to authenticated, service_role;

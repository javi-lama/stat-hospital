import type { CensusPatient } from '@/types/domain';
import { assertUpdated, supabase } from './supabase';
import { listTasks } from './tasks';

const byBedNumber = (a: CensusPatient, b: CensusPatient) =>
    a.bedNumber.localeCompare(b.bedNumber, undefined, { numeric: true, sensitivity: 'base' });

/** Active beds of a ward, in bed order, with their tasks for one day. */
export const getWardCensus = async (wardId: string, dueDate: string, signal: AbortSignal): Promise<CensusPatient[]> => {
    const [beds, tasks] = await Promise.all([
        supabase
            .from('patients')
            .select('id, bed_number, diagnosis, status')
            .eq('ward_id', wardId)
            .is('deleted_at', null)
            .abortSignal(signal),
        listTasks(wardId, dueDate, signal),
    ]);
    if (beds.error) throw beds.error;

    return beds.data
        .map((bed): CensusPatient => ({
            id: bed.id,
            bedNumber: bed.bed_number,
            diagnosis: bed.diagnosis ?? '',
            status: bed.status ?? 'stable',
            tasks: tasks.filter((task) => task.patientId === bed.id),
        }))
        .sort(byBedNumber);
};

const updatePatient = async (
    patientId: string,
    patch: { bed_number?: string; diagnosis?: string; deleted_at?: string | null },
): Promise<void> => {
    const { data, error } = await supabase.from('patients').update(patch).eq('id', patientId).select('id');
    if (error) throw error;
    assertUpdated(data, 'updatePatient');
};

export const updateDiagnosis = (patientId: string, diagnosis: string) => updatePatient(patientId, { diagnosis });

export const updateBedNumber = (patientId: string, bedNumber: string) =>
    updatePatient(patientId, { bed_number: bedNumber });

/** Soft delete: tasks and tracking stay in the database and the bed can be restored. */
export const removeBed = (patientId: string) => updatePatient(patientId, { deleted_at: new Date().toISOString() });

export const restoreBed = async (patientId: string): Promise<string> => {
    const { data, error } = await supabase.rpc('restore_bed', { p_patient_id: patientId });
    if (error) throw error;
    if (!data) throw new Error('restoreBed: no bed was restored');
    return data;
};

export const addBed = async (wardId: string, bedNumber: string): Promise<void> => {
    const { error } = await supabase
        .from('patients')
        .insert({ ward_id: wardId, bed_number: bedNumber, diagnosis: '' });
    if (error) throw error;
};

/** True when a write failed because the ward already has an active bed with that number. */
export const isDuplicateBedError = (error: unknown): boolean =>
    typeof error === 'object' && error !== null && 'code' in error && error.code === '23505';

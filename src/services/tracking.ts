import type { Database } from '@/types/database';
import type { DailyTracking } from '@/types/domain';
import { supabase } from './supabase';

export type TrackingRow = Database['public']['Tables']['daily_tracking']['Row'];

export const mapTrackingRow = (row: TrackingRow): DailyTracking => ({
    evosDone: row.evos_done,
    bhDone: row.bh_done,
    assignedMd: row.assigned_md,
});

/** Tracking of a ward on one day, by patient id. Patients without a record are absent. */
export const listTracking = async (
    wardId: string,
    date: string,
    signal: AbortSignal,
): Promise<Map<string, DailyTracking>> => {
    const { data, error } = await supabase
        .from('daily_tracking')
        .select('*')
        .eq('ward_id', wardId)
        .eq('tracking_date', date)
        .abortSignal(signal);
    if (error) throw error;
    return new Map(data.map((row) => [row.patient_id, mapTrackingRow(row)]));
};

const COLUMNS = { evosDone: 'evos_done', bhDone: 'bh_done', assignedMd: 'assigned_md' } as const;

/** Writes one field only, so that people working on different fields do not overwrite each other. */
export const saveTrackingField = async <K extends keyof DailyTracking>(
    wardId: string,
    patientId: string,
    date: string,
    field: K,
    value: DailyTracking[K],
): Promise<void> => {
    const { error } = await supabase
        .from('daily_tracking')
        .upsert(
            { ward_id: wardId, patient_id: patientId, tracking_date: date, [COLUMNS[field]]: value },
            { onConflict: 'patient_id,tracking_date' },
        );
    if (error) throw error;
};

/** Copies yesterday's non-empty assignees for active beds without overwriting existing today entries. */
export const importPreviousAssignments = async (wardId: string, date: string): Promise<number> => {
    const { data, error } = await supabase.rpc('import_previous_assignments', {
        p_ward_id: wardId,
        p_target_date: date,
    });
    if (error) throw error;
    return data ?? 0;
};

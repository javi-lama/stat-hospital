import { useCallback, useRef } from 'react';
import { toast } from 'sonner';
import { useWardDay } from '@/features/useWardDay';
import { listTracking, mapTrackingRow, saveTrackingField } from '@/services/tracking';
import type { DailyTracking } from '@/types/domain';

const TABLES = ['daily_tracking'] as const;
export const EMPTY_TRACKING: DailyTracking = { evosDone: false, bhDone: false, assignedMd: null };

type Field = keyof DailyTracking;
type Tracking = ReadonlyMap<string, DailyTracking>;

const isSame = (a: DailyTracking, b: DailyTracking) =>
    a.evosDone === b.evosDone && a.bhDone === b.bhDone && a.assignedMd === b.assignedMd;

/** Merges fields into one patient's record, leaving the map alone when nothing changes. */
export const patchTracking = (tracking: Tracking, patientId: string, patch: Partial<DailyTracking>): Tracking => {
    const current = tracking.get(patientId) ?? EMPTY_TRACKING;
    const next = { ...current, ...patch };
    return tracking.has(patientId) && isSame(current, next) ? tracking : new Map(tracking).set(patientId, next);
};

/** EVOS & BH of a ward on one day, saved field by field. */
export function useEvosBh(wardId: string, date: string) {
    /** Fields on screen that the server has not confirmed, by date and patient. */
    const pending = useRef(new Map<string, Partial<DailyTracking>>());

    const load = useCallback(async (ward: string, day: string, signal: AbortSignal): Promise<Tracking> => {
        let tracking: Tracking = await listTracking(ward, day, signal);
        for (const [key, patch] of pending.current) {
            const [pendingDay, patientId] = key.split('|');
            if (pendingDay === day && patientId) tracking = patchTracking(tracking, patientId, patch);
        }
        return tracking;
    }, []);

    const { data, hasFailed, connection, update, reload } = useWardDay<Tracking>({
        name: 'evos-bh',
        wardId,
        date,
        load,
        tables: TABLES,
        onRow: ({ table, row }, store) => {
            if (table !== 'daily_tracking') return;
            const patch = { ...mapTrackingRow(row), ...pending.current.get(`${row.tracking_date}|${row.patient_id}`) };
            store.update((tracking, day) => (day === row.tracking_date ? patchTracking(tracking, row.patient_id, patch) : tracking));
        },
    });

    const setField = useCallback(async <K extends Field>(
        patientId: string,
        field: K,
        value: DailyTracking[K],
        previous: DailyTracking[K],
    ) => {
        const key = `${date}|${patientId}`;
        const inFlight = pending.current.get(key);
        const show = (patch: Partial<DailyTracking>) =>
            update((tracking, day) => (day === date ? patchTracking(tracking, patientId, patch) : tracking));

        pending.current.set(key, { ...inFlight, [field]: value });
        show({ [field]: value });
        if (inFlight && field in inFlight) return; // the save in progress continues with this value

        let confirmed = previous;
        let next = value;
        try {
            do {
                await saveTrackingField(wardId, patientId, date, field, next);
                confirmed = next;
                next = pending.current.get(key)?.[field] as DailyTracking[K];
            } while (next !== confirmed);
        } catch (error) {
            console.error('[evos-bh] save failed:', error);
            show({ [field]: confirmed });
            toast.error('Sin conexión: el cambio no se guardó');
        } finally {
            const rest = { ...pending.current.get(key) };
            delete rest[field];
            if (Object.keys(rest).length > 0) pending.current.set(key, rest);
            else pending.current.delete(key);
        }
    }, [wardId, date, update]);

    return { tracking: data, hasFailed, connection, reload, setField };
}

export type EvosBhActions = Pick<ReturnType<typeof useEvosBh>, 'setField'>;

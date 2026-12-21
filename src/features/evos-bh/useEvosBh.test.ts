import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WardRow } from '@/services/realtime';
import { renderHook } from '@/test/renderHook';
import { patchTracking, useEvosBh } from './useEvosBh';

const mocks = vi.hoisted(() => ({
    listTracking: vi.fn(),
    saveTrackingField: vi.fn(),
    importPreviousAssignments: vi.fn(),
    toastError: vi.fn(),
    toastSuccess: vi.fn(),
    toastInfo: vi.fn(),
    onRow: null as ((change: WardRow) => void) | null,
}));

vi.mock('sonner', () => ({
    toast: {
        error: mocks.toastError,
        success: mocks.toastSuccess,
        info: mocks.toastInfo,
    },
}));

vi.mock('@/services/realtime', () => ({
    subscribeToWard: (_name: string, opts: { onRow: (c: WardRow) => void; onStatus: (live: boolean) => void }) => {
        mocks.onRow = opts.onRow;
        return () => undefined;
    },
}));

vi.mock('@/services/tracking', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/services/tracking')>();
    return {
        ...actual,
        listTracking: mocks.listTracking,
        saveTrackingField: mocks.saveTrackingField,
        importPreviousAssignments: mocks.importPreviousAssignments,
    };
});

const deferred = <T>() => {
    let resolve!: (value: T) => void;
    let reject!: (reason?: unknown) => void;
    const promise = new Promise<T>((res, rej) => {
        resolve = res;
        reject = rej;
    });
    return { promise, resolve, reject };
};

describe('patchTracking', () => {
    it('rolls back one field without touching the others', () => {
        let tracking = patchTracking(new Map(), 'p1', { assignedMd: 'Dra. A' });
        tracking = patchTracking(tracking, 'p1', { bhDone: true });
        tracking = patchTracking(tracking, 'p1', { assignedMd: null });
        expect(tracking.get('p1')).toEqual({ evosDone: false, bhDone: true, assignedMd: null });
    });

    it('returns the same map for an echo of what is on screen', () => {
        const tracking = patchTracking(new Map(), 'p1', { bhDone: true });
        expect(patchTracking(tracking, 'p1', { bhDone: true, evosDone: false })).toBe(tracking);
    });
});

describe('useEvosBh (coalescing & field-granular rollback)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    it('coalesces false -> true -> false on the same field and rolls back to confirmed (true) if the second save fails', async () => {
        mocks.listTracking.mockResolvedValue(new Map());
        const save1 = deferred<void>();
        const save2 = deferred<void>();
        mocks.saveTrackingField
            .mockImplementationOnce(() => save1.promise)
            .mockImplementationOnce(() => save2.promise);

        const hook = await renderHook(() => useEvosBh('w1', '2026-12-19'));

        let p!: Promise<void>;
        await act(async () => {
            p = hook.current.setField('p1', 'bhDone', true, false);
        });
        await act(async () => {
            // Toggled back to false while save1 (true) is still in flight.
            void hook.current.setField('p1', 'bhDone', false, true);
        });
        expect(hook.current.tracking?.get('p1')?.bhDone).toBe(false);
        expect(mocks.saveTrackingField).toHaveBeenCalledTimes(1);

        // save1 (true) succeeds on the server; hook now sends save2 (false), which fails.
        await act(async () => {
            save1.resolve();
            await Promise.resolve();
        });
        expect(mocks.saveTrackingField).toHaveBeenCalledTimes(2);
        expect(mocks.saveTrackingField.mock.calls[1]).toEqual(['w1', 'p1', '2026-12-19', 'bhDone', false]);

        await act(async () => {
            save2.reject(new Error('Offline'));
            await p;
        });

        // Must revert to true (what save1 confirmed in DB), NOT initial false!
        expect(hook.current.tracking?.get('p1')?.bhDone).toBe(true);
        expect(mocks.toastError).toHaveBeenCalledWith('Sin conexión: el cambio no se guardó');
        await hook.unmount();
    });

    it('keeps in-flight pending edits over stale Realtime echoes and isolates rollbacks across fields and days', async () => {
        mocks.listTracking.mockImplementation(async () => new Map());
        const slowBh = deferred<void>();
        const fastMd = deferred<void>();
        mocks.saveTrackingField
            .mockImplementationOnce(() => slowBh.promise)
            .mockImplementationOnce(() => fastMd.promise);

        const hook = await renderHook(({ date }) => useEvosBh('w1', date), { date: '2026-12-19' });

        let pBh!: Promise<void>;
        let pMd!: Promise<void>;
        await act(async () => {
            pBh = hook.current.setField('p1', 'bhDone', true, false);
            pMd = hook.current.setField('p1', 'assignedMd', 'Dra. Sol', null);
        });

        // Stale Realtime row arrives with bh_done = false while bhDone = true is still in flight.
        await act(async () => {
            mocks.onRow?.({
                table: 'daily_tracking',
                row: {
                    id: 'r1',
                    patient_id: 'p1',
                    ward_id: 'w1',
                    tracking_date: '2026-12-19',
                    bh_done: false,
                    evos_done: true,
                    assigned_md: 'Dra. Sol',
                    updated_at: '2026-12-19T12:00:00Z',
                },
            });
        });
        expect(hook.current.tracking?.get('p1')).toEqual({ bhDone: true, evosDone: true, assignedMd: 'Dra. Sol' });

        // Switch screen to yesterday while today's bhDone save fails!
        await hook.rerender({ date: '2026-12-18' });
        await act(async () => {
            fastMd.resolve();
            slowBh.reject(new Error('Failed'));
            await Promise.all([pBh, pMd]);
        });

        // Yesterday is untouched; switching back to today shows bhDone rolled back while evosDone & assignedMd remain!
        expect(hook.current.tracking?.get('p1')).toBeUndefined();
        // Prevent the background reload on rerender from wiping the cached map before checking it:
        const pauseReload = deferred<Map<string, never>>();
        mocks.listTracking.mockImplementationOnce(() => pauseReload.promise);
        await hook.rerender({ date: '2026-12-19' });
        expect(hook.current.tracking?.get('p1')).toEqual({ bhDone: false, evosDone: true, assignedMd: 'Dra. Sol' });

        await hook.unmount();
    });

    it('marks remote colleague updates for 2s while suppressing own echoes, and imports previous assignees', async () => {
        mocks.listTracking.mockResolvedValue(new Map());
        mocks.saveTrackingField.mockResolvedValue(undefined);
        const hook = await renderHook(() => useEvosBh('w1', '2026-12-20'));

        // Remote colleague updates p2 -> remoteMarks gets an entry.
        await act(async () => {
            mocks.onRow?.({
                table: 'daily_tracking',
                row: {
                    id: 'r2',
                    patient_id: 'p2',
                    ward_id: 'w1',
                    tracking_date: '2026-12-20',
                    bh_done: true,
                    evos_done: false,
                    assigned_md: null,
                    updated_at: '2026-12-20T12:00:00Z',
                },
            });
        });
        expect(hook.current.remoteMarks.has('p2')).toBe(true);

        // Own write to p1 followed by echo -> p1 is NOT marked as remote.
        await act(async () => {
            await hook.current.setField('p1', 'evosDone', true, false);
        });
        await act(async () => {
            mocks.onRow?.({
                table: 'daily_tracking',
                row: {
                    id: 'r1',
                    patient_id: 'p1',
                    ward_id: 'w1',
                    tracking_date: '2026-12-20',
                    bh_done: false,
                    evos_done: true,
                    assigned_md: null,
                    updated_at: '2026-12-20T12:00:01Z',
                },
            });
        });
        expect(hook.current.remoteMarks.has('p1')).toBe(false);

        // Import previous day assignees.
        mocks.importPreviousAssignments.mockResolvedValueOnce(3);
        await act(async () => {
            await hook.current.importAssignments();
        });
        expect(mocks.importPreviousAssignments).toHaveBeenCalledWith('w1', '2026-12-20');
        expect(mocks.toastSuccess).toHaveBeenCalledWith('Encargados copiados de ayer: 3');

        await hook.unmount();
    });
});

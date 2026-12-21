import { act } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { WardRow } from '@/services/realtime';
import type { PatientTask, TaskStep } from '@/types/domain';
import { makePatient, makeTask } from '@/test/factories';
import { renderHook } from '@/test/renderHook';
import { useCensus } from './useCensus';

const mocks = vi.hoisted(() => ({
    getWardCensus: vi.fn(),
    addBed: vi.fn(),
    removeBed: vi.fn(),
    restoreBed: vi.fn(),
    dischargeBed: vi.fn(),
    undoDischargeBed: vi.fn(),
    movePatientBed: vi.fn(),
    updateBedNumber: vi.fn(),
    updateDiagnosis: vi.fn(),
    updatePatientStatus: vi.fn(),
    updateTaskSteps: vi.fn(),
    saveTaskEdit: vi.fn(),
    createTask: vi.fn(),
    createTasks: vi.fn(),
    deleteTask: vi.fn(),
    restoreTask: vi.fn(),
    clearDay: vi.fn(),
    restoreDay: vi.fn(),
    importPendingFromPreviousDay: vi.fn(),
    toastSuccess: vi.fn(),
    toastError: vi.fn(),
    toastInfo: vi.fn(),
    onRow: null as ((change: WardRow) => void) | null,
}));

vi.mock('sonner', () => ({
    toast: {
        success: mocks.toastSuccess,
        error: mocks.toastError,
        info: mocks.toastInfo,
    },
}));

vi.mock('@/services/realtime', () => ({
    subscribeToWard: (_name: string, opts: { onRow: (c: WardRow) => void; onStatus: (live: boolean) => void }) => {
        mocks.onRow = opts.onRow;
        return () => undefined;
    },
}));

vi.mock('@/services/patients', () => ({
    getWardCensus: mocks.getWardCensus,
    addBed: mocks.addBed,
    removeBed: mocks.removeBed,
    restoreBed: mocks.restoreBed,
    dischargeBed: mocks.dischargeBed,
    undoDischargeBed: mocks.undoDischargeBed,
    movePatientBed: mocks.movePatientBed,
    updateBedNumber: mocks.updateBedNumber,
    updateDiagnosis: mocks.updateDiagnosis,
    updatePatientStatus: mocks.updatePatientStatus,
    isDuplicateBedError: (e: unknown) => typeof e === 'object' && e !== null && 'code' in e && e.code === '23505',
}));

vi.mock('@/services/tasks', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/services/tasks')>();
    return {
        ...actual,
        updateTaskSteps: mocks.updateTaskSteps,
        saveTaskEdit: mocks.saveTaskEdit,
        createTask: mocks.createTask,
        createTasks: mocks.createTasks,
        deleteTask: mocks.deleteTask,
        restoreTask: mocks.restoreTask,
        clearDay: mocks.clearDay,
        restoreDay: mocks.restoreDay,
        importPendingFromPreviousDay: mocks.importPendingFromPreviousDay,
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

const DAY = '2026-12-19';
const uncheckedThree = (): TaskStep[] => [
    { label: 'Ordenado', value: false },
    { label: 'Hecho', value: false },
    { label: 'Revisado', value: false },
];

describe('useCensus (coalescing & partial failure safety)', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
    });

    it('coalesces rapid 3-step clicks on a clinical task without blocking toasts', async () => {
        const task = makeTask({ id: 't1', steps: uncheckedThree() });
        mocks.getWardCensus.mockResolvedValue([makePatient({ id: 'p1', tasks: [task] })]);

        const req1 = deferred<PatientTask>();
        const req2 = deferred<PatientTask>();
        mocks.updateTaskSteps
            .mockImplementationOnce(() => req1.promise)
            .mockImplementationOnce(() => req2.promise);

        const hook = await renderHook(() => useCensus('w1', DAY));
        const liveTask = () => hook.current.patients[0]!.tasks[0]!;

        // Rapidly check step 0, step 1, step 2 while req1 is still in flight.
        let p0!: Promise<void>;
        await act(async () => {
            p0 = hook.current.actions.toggleStep(liveTask(), 0);
        });
        await act(async () => {
            void hook.current.actions.toggleStep(liveTask(), 1);
            void hook.current.actions.toggleStep(liveTask(), 2);
        });

        // Optimistically complete immediately, with zero blocking info toasts.
        expect(liveTask().steps.map((s) => s.value)).toEqual([true, true, true]);
        expect(liveTask().isCompleted).toBe(true);
        expect(mocks.toastInfo).not.toHaveBeenCalled();
        expect(mocks.updateTaskSteps).toHaveBeenCalledTimes(1);

        // req1 resolves -> steps 1 & 2 are sent together in a single coalesced request (req2).
        await act(async () => {
            req1.resolve({
                ...task,
                steps: [{ label: 'Ordenado', value: true }, { label: 'Hecho', value: false }, { label: 'Revisado', value: false }],
            });
            await Promise.resolve();
        });
        expect(mocks.updateTaskSteps).toHaveBeenCalledTimes(2);
        expect(mocks.updateTaskSteps.mock.calls[1]![1].map((s: TaskStep) => s.value)).toEqual([true, true, true]);

        await act(async () => {
            req2.resolve({
                ...task,
                isCompleted: true,
                steps: [{ label: 'Ordenado', value: true }, { label: 'Hecho', value: true }, { label: 'Revisado', value: true }],
            });
            await p0;
        });
        expect(liveTask().isCompleted).toBe(true);
        await hook.unmount();
    });

    it('rolls back ONLY unconfirmed steps when a coalesced follow-up fails, keeping confirmed and Realtime steps', async () => {
        const task = makeTask({ id: 't1', steps: uncheckedThree() });
        mocks.getWardCensus.mockResolvedValue([makePatient({ id: 'p1', tasks: [task] })]);

        const req1 = deferred<PatientTask>();
        const req2 = deferred<PatientTask>();
        mocks.updateTaskSteps
            .mockImplementationOnce(() => req1.promise)
            .mockImplementationOnce(() => req2.promise);

        const hook = await renderHook(() => useCensus('w1', DAY));
        const liveTask = () => hook.current.patients[0]!.tasks[0]!;

        let p0!: Promise<void>;
        await act(async () => {
            p0 = hook.current.actions.toggleStep(liveTask(), 0); // will succeed
        });
        await act(async () => {
            void hook.current.actions.toggleStep(liveTask(), 1); // will fail in req2
        });

        // Meanwhile, another doctor checks step 2 via Realtime!
        await act(async () => {
            mocks.onRow?.({
                table: 'tasks',
                row: {
                    id: 't1',
                    patient_id: 'p1',
                    ward_id: 'w1',
                    description: task.description,
                    type: 'lab',
                    is_completed: false,
                    steps: [
                        { label: 'Ordenado', value: false },
                        { label: 'Hecho', value: false },
                        { label: 'Revisado', value: true },
                    ],
                    due_date: DAY,
                    created_at: task.createdAt,
                    deleted_at: null,
                    category: null,
                    workflow_type: null,
                },
            });
        });

        // req1 confirms step 0 = true; req2 (for step 1 = true) fails!
        await act(async () => {
            req1.resolve({
                ...task,
                steps: [{ label: 'Ordenado', value: true }, { label: 'Hecho', value: false }, { label: 'Revisado', value: true }],
            });
            await Promise.resolve();
        });
        await act(async () => {
            req2.reject(new Error('Wi-Fi dropped'));
            await p0;
        });

        // Step 0 stays true (confirmed), step 1 reverts to false (failed), step 2 stays true (other doctor's Realtime).
        expect(liveTask().steps.map((s) => s.value)).toEqual([true, false, true]);
        expect(mocks.toastError).toHaveBeenCalledWith('Sin conexión: el cambio no se guardó');
        await hook.unmount();
    });

    it('protects newer bed diagnosis edits from late failure rollback of an earlier edit, and surfaces 23505 in Spanish', async () => {
        const patient = makePatient({ id: 'p1', diagnosis: 'NAC' });
        mocks.getWardCensus.mockResolvedValue([patient]);

        const edit1 = deferred<void>();
        const edit2 = deferred<void>();
        mocks.updateDiagnosis
            .mockImplementationOnce(() => edit1.promise)
            .mockImplementationOnce(() => edit2.promise);

        const hook = await renderHook(() => useCensus('w1', DAY));

        let p1!: Promise<void>;
        let p2!: Promise<void>;
        await act(async () => {
            p1 = hook.current.actions.patchBed(hook.current.patients[0]!, 'diagnosis', 'NAC III');
        });
        await act(async () => {
            p2 = hook.current.actions.patchBed(hook.current.patients[0]!, 'diagnosis', 'NAC IV');
        });

        await act(async () => {
            edit2.resolve();
            await p2;
        });
        await act(async () => {
            edit1.reject(new Error('Timeout'));
            await p1;
        });

        expect(hook.current.patients[0]!.diagnosis).toBe('NAC IV');

        // Duplicate bed number error 23505 translates to clinical Spanish message.
        mocks.addBed.mockRejectedValueOnce({ code: '23505' });
        await act(async () => {
            await hook.current.actions.addBed('87');
        });
        expect(mocks.toastError).toHaveBeenCalledWith('Ya existe una cama con ese número en el servicio');

        // Clearing an already-empty day does not offer a useless DESHACER toast.
        mocks.clearDay.mockResolvedValueOnce({ wardId: 'w1', dueDate: DAY, deletedAt: 'now', count: 0 });
        await act(async () => {
            await hook.current.actions.clearTasks();
        });
        expect(mocks.toastInfo).toHaveBeenCalledWith('No había tareas activas para borrar');
        expect(mocks.toastSuccess).not.toHaveBeenCalled();

        // Undoing a bed deletion restores atomically and notifies if its number had to be suffixed.
        mocks.removeBed.mockResolvedValueOnce(undefined);
        mocks.restoreBed.mockResolvedValueOnce('87 (2)');
        await act(async () => {
            await hook.current.actions.removeBed(makePatient({ id: 'p1', bedNumber: '87' }));
        });
        const undoOptions = mocks.toastSuccess.mock.calls.at(-1)?.[1] as { action?: { onClick?: () => void } } | undefined;
        await act(async () => {
            await undoOptions?.action?.onClick?.();
        });
        expect(mocks.restoreBed).toHaveBeenCalledWith('p1');
        expect(mocks.toastInfo).toHaveBeenCalledWith('La cama 87 ya estaba ocupada: se restauró como 87 (2)');

        await hook.unmount();
    });

    it('supports batch task creation, full task editing across beds, discharge + undo, bed swap, and discharge_ready rollback', async () => {
        const task = makeTask({ id: 't1', patientId: 'p1', description: 'Hemograma', dueDate: DAY });
        const p1 = makePatient({ id: 'p1', bedNumber: '87', tasks: [task] });
        const p2 = makePatient({ id: 'p2', bedNumber: '88', tasks: [] });
        mocks.getWardCensus.mockResolvedValue([p1, p2]);

        const hook = await renderHook(() => useCensus('w1', DAY));

        // 1. Multi-line batch creation
        mocks.createTasks.mockResolvedValueOnce([
            makeTask({ id: 't2', patientId: 'p1', description: 'PCR' }),
            makeTask({ id: 't3', patientId: 'p1', description: 'AGA' }),
        ]);
        let ok = false;
        await act(async () => {
            ok = await hook.current.actions.addTasks([
                { patientId: 'p1', type: 'lab', workflow: 'admin', description: 'PCR', dueDate: DAY },
                { patientId: 'p1', type: 'lab', workflow: 'admin', description: 'AGA', dueDate: DAY },
            ]);
        });
        expect(ok).toBe(true);
        expect(mocks.toastSuccess).toHaveBeenCalledWith('Tareas creadas: 2');
        expect(hook.current.patients[0]!.tasks.map((t) => t.id)).toEqual(['t1', 't2', 't3']);

        // 2. Full task edit moving task from p1 -> p2, returning false on offline error without throwing
        mocks.saveTaskEdit.mockRejectedValueOnce(new Error('Offline'));
        await act(async () => {
            ok = await hook.current.actions.editTask(task, {
                patientId: 'p2',
                description: 'Hemograma urgente',
                type: 'lab',
                steps: task.steps,
                dueDate: DAY,
            });
        });
        expect(ok).toBe(false);

        mocks.saveTaskEdit.mockResolvedValueOnce({ ...task, patientId: 'p2', description: 'Hemograma urgente' });
        await act(async () => {
            ok = await hook.current.actions.editTask(task, {
                patientId: 'p2',
                description: 'Hemograma urgente',
                type: 'lab',
                steps: task.steps,
                dueDate: DAY,
            });
        });
        expect(ok).toBe(true);
        expect(hook.current.patients[1]!.tasks.map((t) => t.id)).toEqual(['t1']);

        // 3. Optimistic toggleDischargeReady rolls back ONLY status if server fails
        mocks.updatePatientStatus.mockRejectedValueOnce(new Error('Offline'));
        await act(async () => {
            await hook.current.actions.toggleDischargeReady(hook.current.patients[0]!);
        });
        expect(hook.current.patients[0]!.status).toBe('stable');

        // 4. Discharge bed + DESHACER calls undoDischargeBed
        mocks.dischargeBed.mockResolvedValueOnce('p1-new');
        mocks.undoDischargeBed.mockResolvedValueOnce('87');
        await act(async () => {
            await hook.current.actions.dischargeBed(p1);
        });
        const undoDischarge = mocks.toastSuccess.mock.calls.at(-1)?.[1] as { action?: { onClick?: () => void } } | undefined;
        await act(async () => {
            await undoDischarge?.action?.onClick?.();
        });
        expect(mocks.undoDischargeBed).toHaveBeenCalledWith('p1', 'p1-new');

        // 5. Move / swap bed toast and inline failure return
        mocks.movePatientBed.mockResolvedValueOnce(true);
        await act(async () => {
            ok = await hook.current.actions.moveBed(p1, '88');
        });
        expect(ok).toBe(true);
        expect(mocks.toastSuccess).toHaveBeenCalledWith('Camas 87 y 88 intercambiadas');

        mocks.movePatientBed.mockRejectedValueOnce(new Error('Offline'));
        await act(async () => {
            ok = await hook.current.actions.moveBed(p1, '89');
        });
        expect(ok).toBe(false);

        await hook.unmount();
    });

    describe('marks', () => {
        const steps: TaskStep[] = [{ label: 'Hecho', value: false }];
        const task = makeTask({ id: 't1', steps });
        const receive = (id: string, isDone: boolean) => act(async () => {
            mocks.onRow?.({
                table: 'tasks',
                row: {
                    id, patient_id: 'p1', ward_id: 'w1', description: task.description, type: 'lab',
                    is_completed: isDone, steps: [{ label: 'Hecho', value: isDone }], due_date: DAY,
                    created_at: task.createdAt, deleted_at: null, category: null, workflow_type: null,
                },
            });
        });

        beforeEach(() => {
            mocks.getWardCensus.mockResolvedValue([
                makePatient({ id: 'p1', tasks: [task] }),
                makePatient({ id: 'p2', bedNumber: '88' }),
            ]);
        });

        it('marks what a colleague adds or changes, only in that bed', async () => {
            const hook = await renderHook(() => useCensus('w1', DAY));
            await receive('t1', true);
            expect(hook.current.marks.get('p1')?.get('t1')).toMatchObject({ isNew: false, isRemote: true });
            await receive('t9', false);
            expect(hook.current.marks.get('p1')?.get('t9')).toMatchObject({ isNew: true, isRemote: true });
            expect(hook.current.marks.has('p2')).toBe(false);
        });

        it('does not take the echoes of our own writes for a colleague', async () => {
            const hook = await renderHook(() => useCensus('w1', DAY));
            mocks.updateTaskSteps.mockResolvedValue({ ...task, isCompleted: true, steps: [{ label: 'Hecho', value: true }] });
            await act(async () => hook.current.actions.toggleStep(hook.current.patients[0]!.tasks[0]!, 0));
            await receive('t1', true);
            await receive('t1', false); // a late echo of an older write
            expect(hook.current.marks.size).toBe(0);

            const creation = deferred<PatientTask>();
            mocks.createTask.mockReturnValue(creation.promise);
            await act(async () => {
                void hook.current.actions.addTask({
                    patientId: 'p1', type: 'lab', workflow: 'admin', description: 'Hemograma', dueDate: DAY,
                });
            });
            await receive('t9', false); // arrives before the response
            await act(async () => creation.resolve(makeTask({ id: 't9', steps })));
            expect(hook.current.marks.get('p1')?.get('t9')).toMatchObject({ isNew: true, isRemote: false });
        });
    });
});

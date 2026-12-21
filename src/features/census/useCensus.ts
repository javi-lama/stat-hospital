import { useCallback, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import { useWardDay } from '@/features/useWardDay';
import {
    addBed,
    dischargeBed,
    getWardCensus,
    isDuplicateBedError,
    movePatientBed,
    removeBed,
    restoreBed,
    undoDischargeBed,
    updateBedNumber,
    updateDiagnosis,
    updatePatientStatus,
} from '@/services/patients';
import {
    clearDay,
    createTask,
    createTasks,
    deleteTask,
    importPendingFromPreviousDay,
    mapTaskRow,
    restoreDay,
    restoreTask,
    saveTaskEdit,
    updateTaskSteps,
    type NewTask,
    type TaskEdit,
} from '@/services/tasks';
import type { CensusPatient, PatientTask } from '@/types/domain';
import {
    applyPending,
    describeChange,
    patchPatient,
    patchTask,
    removeTask,
    setStep,
    upsertTask,
    type PendingSteps,
} from './censusReducers';
import { useTaskMarks } from './useTaskMarks';

const TABLES = ['patients', 'tasks'] as const;
const NO_PATIENTS: CensusPatient[] = [];
/** Realtime echoes of our own write can arrive this long after it. */
const ECHO_MS = 2000;

const withTask = (task: PatientTask, pending: PendingSteps) => (patients: CensusPatient[], day: string) =>
    upsertTask(patients, applyPending(task, pending), day);

/** Runs a write, reporting a failure to the user. Resolves to undefined when it fails. */
const attempt = async <T>(write: () => Promise<T>, errorMessage: string): Promise<T | undefined> => {
    try {
        return await write();
    } catch (error) {
        console.error(errorMessage, error);
        toast.error(isDuplicateBedError(error) ? 'Ya existe una cama con ese número en el servicio' : errorMessage);
        return undefined;
    }
};

/**
 * The census of a ward on one day: single source of truth for cards, totals and handoff.
 * Actions show their result at once and undo exactly their own change if the server refuses it.
 */
export function useCensus(wardId: string, date: string) {
    /** Desired unconfirmed step values by task id -> step index -> value. */
    const pending = useRef(new Map<string, Map<number, boolean>>());
    /** Last confirmed step values for tasks whose save loop is currently running. */
    const confirmedInFlight = useRef(new Map<string, Map<number, boolean>>());

    const { marks, markTask } = useTaskMarks();
    /** When this device last wrote each task, so its echo is not shown as a colleague's change. */
    const ownWrites = useRef(new Map<string, number>());
    /** Own writes in flight that add tasks whose ids are not known yet. */
    const ownAdditions = useRef(0);

    const load = useCallback(async (ward: string, day: string, signal: AbortSignal) => {
        const patients = await getWardCensus(ward, day, signal);
        return patients.map((patient) => ({
            ...patient,
            tasks: patient.tasks.map((task) => applyPending(task, pending.current)),
        }));
    }, []);

    const { data, hasFailed, connection, update, reload } = useWardDay<CensusPatient[]>({
        name: 'census',
        wardId,
        date,
        load,
        tables: TABLES,
        onRow: ({ table, row }, store) => {
            if (table === 'patients') void store.reload();
            if (table !== 'tasks') return;
            if (row.deleted_at) store.update((patients) => removeTask(patients, row.id));
            else {
                const task = applyPending(mapTaskRow(row), pending.current);
                const change = store.data && describeChange(store.data, task, date);
                store.update(withTask(task, pending.current));
                const isOwn = ownAdditions.current > 0 || Date.now() - (ownWrites.current.get(task.id) ?? 0) < ECHO_MS;
                if (change === 'added' || (change === 'changed' && !isOwn)) {
                    markTask(task, { isNew: change === 'added', isRemote: !isOwn });
                }
            }
        },
    });

    const showTask = useCallback((task: PatientTask) => update(withTask(task, pending.current)), [update]);

    const noteOwnWrite = useCallback((taskId: string) => ownWrites.current.set(taskId, Date.now()), []);

    /** Runs a write that adds tasks, including the reload that shows them. */
    const addingTasks = useCallback(async <T>(write: () => Promise<T>): Promise<T> => {
        ownAdditions.current += 1;
        try {
            return await write();
        } finally {
            ownAdditions.current -= 1;
        }
    }, []);

    const toggleStep = useCallback(async (task: PatientTask, index: number) => {
        const step = task.steps[index];
        if (!step) return;

        let taskPending = pending.current.get(task.id);
        if (!taskPending) {
            taskPending = new Map();
            pending.current.set(task.id, taskPending);
        }
        let confirmed = confirmedInFlight.current.get(task.id);
        const isAlreadySaving = confirmed !== undefined;
        if (!confirmed) {
            confirmed = new Map();
            confirmedInFlight.current.set(task.id, confirmed);
        }

        const currentValue = taskPending.get(index) ?? step.value;
        if (!confirmed.has(index)) confirmed.set(index, step.value);
        const nextValue = !currentValue;
        taskPending.set(index, nextValue);
        update((patients) => patchTask(patients, task.id, (t) => setStep(t, index, nextValue)));
        if (isAlreadySaving) return; // the save in flight will pick up the coalesced steps

        let baseTask = task;
        try {
            while (taskPending.size > 0) {
                const batch = new Map(taskPending);
                let candidate = baseTask;
                for (const [stepIdx, val] of batch) candidate = setStep(candidate, stepIdx, val);

                noteOwnWrite(task.id);
                baseTask = await updateTaskSteps(task.id, candidate.steps);
                noteOwnWrite(task.id);
                for (const [stepIdx, val] of batch) {
                    confirmed.set(stepIdx, val);
                    if (taskPending.get(stepIdx) === val) taskPending.delete(stepIdx);
                }
            }
            pending.current.delete(task.id);
            confirmedInFlight.current.delete(task.id);
            showTask(baseTask);
        } catch (error) {
            console.error('Sin conexión: el cambio no se guardó', error);
            toast.error('Sin conexión: el cambio no se guardó');
            const rollback = new Map(
                [...taskPending.keys()].flatMap((stepIdx) => {
                    const prev = confirmed.get(stepIdx);
                    return prev !== undefined ? [[stepIdx, prev] as const] : [];
                }),
            );
            pending.current.delete(task.id);
            confirmedInFlight.current.delete(task.id);
            update((patients) => patchTask(patients, task.id, (t) => {
                let reverted = t;
                for (const [stepIdx, val] of rollback) reverted = setStep(reverted, stepIdx, val);
                return reverted;
            }));
        }
    }, [update, showTask, noteOwnWrite]);

    const addTask = useCallback(async (task: NewTask) => {
        const created = await addingTasks(() => attempt(() => createTask(task, wardId), 'Error al crear la tarea'));
        if (!created) return false;
        noteOwnWrite(created.id);
        showTask(created);
        markTask(created, { isNew: true, isRemote: false });
        toast.success('Tarea creada');
        return true;
    }, [wardId, showTask, addingTasks, noteOwnWrite, markTask]);

    const addTasks = useCallback(async (tasks: NewTask[]) => {
        const created = await addingTasks(() => attempt(() => createTasks(tasks, wardId), 'Error al crear las tareas'));
        if (!created) return false;
        for (const item of created) {
            noteOwnWrite(item.id);
            showTask(item);
            markTask(item, { isNew: true, isRemote: false });
        }
        toast.success(created.length === 1 ? 'Tarea creada' : `Tareas creadas: ${created.length}`);
        return true;
    }, [wardId, showTask, addingTasks, noteOwnWrite, markTask]);

    const editTask = useCallback(async (task: PatientTask, edit: TaskEdit): Promise<boolean> => {
        noteOwnWrite(task.id);
        try {
            const saved = await saveTaskEdit(task.id, edit);
            noteOwnWrite(task.id);
            showTask(saved);
            toast.success('Tarea actualizada');
            return true;
        } catch (error) {
            console.error('Error al actualizar la tarea', error);
            return false;
        }
    }, [showTask, noteOwnWrite]);

    const removeTaskWithUndo = useCallback(async (task: PatientTask) => {
        update((patients) => removeTask(patients, task.id));
        const ok = await attempt(async () => {
            await deleteTask(task.id, task.dueDate);
            return true;
        }, 'Error al borrar la tarea');
        if (!ok) {
            showTask(task);
            return;
        }
        undoToast('Tarea borrada', async () => {
            noteOwnWrite(task.id);
            const restored = await attempt(() => restoreTask(task.id), 'Error al restaurar la tarea');
            if (!restored) return;
            noteOwnWrite(task.id);
            showTask(restored);
            markTask(restored, { isNew: true, isRemote: false });
        });
    }, [update, showTask, noteOwnWrite, markTask]);

    const clearTasks = useCallback(async () => {
        const cleared = await attempt(() => clearDay(wardId, date), 'Error al borrar las tareas');
        await reload();
        if (!cleared) return;
        if (cleared.count === 0) {
            toast.info('No había tareas activas para borrar');
            return;
        }
        undoToast(`Tareas borradas: ${cleared.count}`, () => addingTasks(async () => {
            await attempt(() => restoreDay(cleared), 'Error al restaurar las tareas');
            await reload();
        }));
    }, [wardId, date, reload, addingTasks]);

    const importPending = useCallback((selectedDate: Date) => addingTasks(async () => {
        const result = await attempt(
            () => importPendingFromPreviousDay(wardId, selectedDate),
            'Error al importar tareas',
        );
        if (!result) return;
        if (result.imported > 0) toast.success(`Tareas importadas de ayer: ${result.imported}`);
        else if (result.alreadyThere > 0) toast.info('Las tareas de ayer ya estaban importadas');
        else toast.info('No hay tareas pendientes de ayer');
        await reload();
    }), [wardId, reload, addingTasks]);

    const patchBed = useCallback(async (
        patient: CensusPatient,
        field: 'bedNumber' | 'diagnosis',
        value: string,
    ) => {
        const save = field === 'bedNumber' ? updateBedNumber : updateDiagnosis;
        update((patients) => patchPatient(patients, patient.id, { [field]: value }));
        const ok = await attempt(async () => {
            await save(patient.id, value);
            return true;
        }, field === 'bedNumber' ? 'Error al actualizar el número de cama' : 'Error al actualizar el diagnóstico');
        if (!ok) update((patients) => patchPatient(patients, patient.id, { [field]: patient[field] }, { [field]: value }));
        else if (field === 'bedNumber') await reload(); // beds are sorted by number
    }, [update, reload]);

    const addBedNumber = useCallback(async (bedNumber: string) => {
        const ok = await attempt(async () => {
            await addBed(wardId, bedNumber);
            return true;
        }, 'Error al añadir la cama');
        if (ok) toast.success(`Cama ${bedNumber} añadida`);
        await reload();
    }, [wardId, reload]);

    const removeBedWithUndo = useCallback(async (patient: CensusPatient) => {
        const ok = await attempt(async () => {
            await removeBed(patient.id);
            return true;
        }, 'Error al borrar la cama');
        await reload();
        if (!ok) return;
        undoToast(`Cama ${patient.bedNumber} borrada`, () => addingTasks(async () => {
            const restoredNumber = await attempt(() => restoreBed(patient.id), 'Error al restaurar la cama');
            if (restoredNumber && restoredNumber !== patient.bedNumber) {
                toast.info(`La cama ${patient.bedNumber} ya estaba ocupada: se restauró como ${restoredNumber}`);
            }
            await reload();
        }));
    }, [reload, addingTasks]);

    const toggleDischargeReady = useCallback(async (patient: CensusPatient) => {
        const nextStatus = patient.status === 'discharge_ready' ? 'stable' : 'discharge_ready';
        update((patients) => patchPatient(patients, patient.id, { status: nextStatus }));
        const ok = await attempt(async () => {
            await updatePatientStatus(patient.id, nextStatus);
            return true;
        }, 'Error al actualizar el estado de la cama');
        if (ok) {
            toast.success(
                nextStatus === 'discharge_ready'
                    ? `Cama ${patient.bedNumber}: posible alta`
                    : `Cama ${patient.bedNumber}: sin posible alta`,
            );
        } else {
            update((patients) => patchPatient(patients, patient.id, { status: patient.status }, { status: nextStatus }));
        }
    }, [update]);

    const dischargeBedWithUndo = useCallback(async (patient: CensusPatient) => {
        const newPatientId = await addingTasks(() => attempt(
            () => dischargeBed(patient.id),
            'Error al vaciar la cama',
        ));
        await reload();
        if (!newPatientId) return;
        undoToast(`Alta en cama ${patient.bedNumber}: cama libre`, () => addingTasks(async () => {
            const restoredNumber = await attempt(
                () => undoDischargeBed(patient.id, newPatientId),
                'Error al deshacer el alta',
            );
            if (restoredNumber && restoredNumber !== patient.bedNumber) {
                toast.info(`La cama ${patient.bedNumber} ya tiene tareas: el paciente anterior se restauró en ${restoredNumber}`);
            }
            await reload();
        }));
    }, [reload, addingTasks]);

    const moveBed = useCallback(async (patient: CensusPatient, targetBedNumber: string): Promise<boolean> => {
        const target = targetBedNumber.trim();
        if (!target || target === patient.bedNumber) return true;
        try {
            const swapped = await movePatientBed(patient.id, target);
            await reload();
            toast.success(swapped
                ? `Camas ${patient.bedNumber} y ${target} intercambiadas`
                : `Paciente trasladado a la cama ${target}`);
            return true;
        } catch (error) {
            console.error('Error al trasladar la cama', error);
            return false;
        }
    }, [reload]);

    const actions = useMemo(() => ({
        toggleStep,
        addTask,
        addTasks,
        editTask,
        removeTask: removeTaskWithUndo,
        clearTasks,
        importPending,
        patchBed,
        addBed: addBedNumber,
        removeBed: removeBedWithUndo,
        toggleDischargeReady,
        dischargeBed: dischargeBedWithUndo,
        moveBed,
    }), [
        toggleStep, addTask, addTasks, editTask, removeTaskWithUndo, clearTasks,
        importPending, patchBed, addBedNumber, removeBedWithUndo, toggleDischargeReady,
        dischargeBedWithUndo, moveBed,
    ]);

    return {
        patients: data ?? NO_PATIENTS,
        marks,
        isLoaded: data !== undefined,
        hasFailed,
        connection,
        reload,
        actions,
    };
}

export type Census = ReturnType<typeof useCensus>;
export type CensusActions = Census['actions'];

function undoToast(message: string, onUndo: () => Promise<void>) {
    toast.success(message, { action: { label: 'DESHACER', onClick: () => void onUndo() }, duration: 5000 });
}

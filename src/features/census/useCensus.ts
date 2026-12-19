import { useCallback, useMemo, useRef } from 'react';
import { toast } from 'sonner';
import { useWardDay } from '@/features/useWardDay';
import {
    addBed,
    getWardCensus,
    isDuplicateBedError,
    removeBed,
    restoreBed,
    updateBedNumber,
    updateDiagnosis,
} from '@/services/patients';
import {
    clearDay,
    createTask,
    deleteTask,
    importPendingFromPreviousDay,
    mapTaskRow,
    restoreDay,
    restoreTask,
    updateTaskDescription,
    updateTaskSteps,
    type NewTask,
} from '@/services/tasks';
import type { CensusPatient, PatientTask } from '@/types/domain';
import {
    applyPending,
    patchPatient,
    patchTask,
    removeTask,
    setStep,
    upsertTask,
    type PendingStep,
    type PendingSteps,
} from './censusReducers';

const TABLES = ['patients', 'tasks'] as const;
const NO_PATIENTS: CensusPatient[] = [];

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
    const pending = useRef(new Map<string, PendingStep>());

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
            else store.update(withTask(mapTaskRow(row), pending.current));
        },
    });

    const showTask = useCallback((task: PatientTask) => update(withTask(task, pending.current)), [update]);

    const toggleStep = useCallback(async (task: PatientTask, index: number) => {
        const step = task.steps[index];
        if (!step) return;
        if (pending.current.has(task.id)) {
            toast.info('La tarea se está guardando, espera un momento…');
            return;
        }
        const value = !step.value;
        pending.current.set(task.id, { index, value });
        update((patients) => patchTask(patients, task.id, (t) => setStep(t, index, value)));

        const saved = await attempt(
            () => updateTaskSteps(task.id, setStep(task, index, value).steps),
            'Sin conexión: el cambio no se guardó',
        );
        pending.current.delete(task.id);
        if (saved) showTask(saved);
        else update((patients) => patchTask(patients, task.id, (t) => setStep(t, index, !value)));
    }, [update, showTask]);

    const addTask = useCallback(async (task: NewTask) => {
        const created = await attempt(() => createTask(task), 'Error al crear la tarea');
        if (!created) return false;
        showTask(created);
        toast.success('Tarea creada');
        return true;
    }, [showTask]);

    const editTask = useCallback(async (task: PatientTask, description: string) => {
        const setDescription = (from: string, to: string) =>
            update((patients) => patchTask(patients, task.id, (t) =>
                (t.description === from ? { ...t, description: to } : t)));

        setDescription(task.description, description);
        const saved = await attempt(() => updateTaskDescription(task.id, description), 'Error al actualizar la tarea');
        if (saved) toast.success('Tarea actualizada');
        else setDescription(description, task.description);
    }, [update]);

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
            const restored = await attempt(() => restoreTask(task.id), 'Error al restaurar la tarea');
            if (restored) showTask(restored);
        });
    }, [update, showTask]);

    const clearTasks = useCallback(async () => {
        const cleared = await attempt(() => clearDay(wardId, date), 'Error al borrar las tareas');
        await reload();
        if (!cleared) return;
        undoToast(`Tareas borradas: ${cleared.count}`, async () => {
            await attempt(() => restoreDay(cleared), 'Error al restaurar las tareas');
            await reload();
        });
    }, [wardId, date, reload]);

    const importPending = useCallback(async (selectedDate: Date, activePatientIds: string[]) => {
        const result = await attempt(
            () => importPendingFromPreviousDay(wardId, activePatientIds, selectedDate),
            'Error al importar tareas',
        );
        if (!result) return;
        if (result.imported > 0) toast.success(`Tareas importadas de ayer: ${result.imported}`);
        else if (result.alreadyThere > 0) toast.info('Las tareas de ayer ya estaban importadas');
        else toast.info('No hay tareas pendientes de ayer');
        await reload();
    }, [wardId, reload]);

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
        if (!ok) update((patients) => patchPatient(patients, patient.id, { [field]: patient[field] }));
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
        undoToast(`Cama ${patient.bedNumber} borrada`, async () => {
            await attempt(() => restoreBed(patient.id), 'Error al restaurar la cama');
            await reload();
        });
    }, [reload]);

    const actions = useMemo(() => ({
        toggleStep,
        addTask,
        editTask,
        removeTask: removeTaskWithUndo,
        clearTasks,
        importPending,
        patchBed,
        addBed: addBedNumber,
        removeBed: removeBedWithUndo,
    }), [
        toggleStep, addTask, editTask, removeTaskWithUndo, clearTasks,
        importPending, patchBed, addBedNumber, removeBedWithUndo,
    ]);

    return {
        patients: data ?? NO_PATIENTS,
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

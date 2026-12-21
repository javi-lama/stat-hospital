import type { CensusPatient, PatientTask } from '@/types/domain';

// Pure updates of one day of census. They return the same reference when nothing
// changes, so memoized cards do not render again.

/** Steps on screen that are not yet confirmed by the server, by task id and step index. */
export type PendingTaskSteps = ReadonlyMap<number, boolean>;
export type PendingSteps = ReadonlyMap<string, PendingTaskSteps>;

export const setStep = (task: PatientTask, index: number, value: boolean): PatientTask => {
    if (task.steps[index]?.value === value || !task.steps[index]) return task;
    const steps = task.steps.map((step, i) => (i === index ? { ...step, value } : step));
    return { ...task, steps, isCompleted: steps.every((step) => step.value) };
};

/** Keeps unconfirmed steps when older data arrives from the server. */
export const applyPending = (task: PatientTask, pending: PendingSteps): PatientTask => {
    const steps = pending.get(task.id);
    if (!steps) return task;
    let next = task;
    for (const [index, value] of steps) next = setStep(next, index, value);
    return next;
};

const mapPatients = (
    patients: CensusPatient[],
    change: (patient: CensusPatient) => CensusPatient,
): CensusPatient[] => {
    const next = patients.map(change);
    return next.some((patient, i) => patient !== patients[i]) ? next : patients;
};

type PatientPatch = Partial<Pick<CensusPatient, 'bedNumber' | 'diagnosis' | 'status'>>;

export const patchPatient = (
    patients: CensusPatient[],
    patientId: string,
    patch: PatientPatch,
    /** On rollback, only undo if the field has not been edited again meanwhile. */
    expected?: PatientPatch,
): CensusPatient[] =>
    mapPatients(patients, (patient) => {
        if (patient.id !== patientId) return patient;
        if (expected) {
            if (expected.bedNumber !== undefined && patient.bedNumber !== expected.bedNumber) return patient;
            if (expected.diagnosis !== undefined && patient.diagnosis !== expected.diagnosis) return patient;
            if (expected.status !== undefined && patient.status !== expected.status) return patient;
        }
        const next = { ...patient, ...patch };
        return next.bedNumber === patient.bedNumber
            && next.diagnosis === patient.diagnosis
            && next.status === patient.status
            ? patient
            : next;
    });

export const patchTask = (
    patients: CensusPatient[],
    taskId: string,
    change: (task: PatientTask) => PatientTask,
): CensusPatient[] =>
    mapPatients(patients, (patient) => {
        const tasks = patient.tasks.map((task) => (task.id === taskId ? change(task) : task));
        return tasks.some((task, i) => task !== patient.tasks[i]) ? { ...patient, tasks } : patient;
    });

export const removeTask = (patients: CensusPatient[], taskId: string): CensusPatient[] =>
    mapPatients(patients, (patient) =>
        patient.tasks.some((task) => task.id === taskId)
            ? { ...patient, tasks: patient.tasks.filter((task) => task.id !== taskId) }
            : patient);

const isSameTask = (a: PatientTask, b: PatientTask) =>
    a.description === b.description
    && a.type === b.type
    && a.isCompleted === b.isCompleted
    && a.steps.length === b.steps.length
    && a.steps.every((step, i) => step.value === b.steps[i]?.value && step.label === b.steps[i]?.label);

const byCreation = (a: PatientTask, b: PatientTask) => Date.parse(a.createdAt) - Date.parse(b.createdAt);

/** What a task from the server would change on screen. Null for an echo of what is already there. */
export const describeChange = (patients: CensusPatient[], task: PatientTask, day: string): 'added' | 'changed' | null => {
    if (task.dueDate !== day || upsertTask(patients, task, day) === patients) return null;
    const isOnScreen = patients.some(({ id, tasks }) => id === task.patientId && tasks.some((t) => t.id === task.id));
    return isOnScreen ? 'changed' : 'added';
};

/** Puts a task where it belongs: in its patient (removing from any prior bed), and only on its own day. */
export const upsertTask = (patients: CensusPatient[], task: PatientTask, day: string): CensusPatient[] => {
    if (task.dueDate !== day) return removeTask(patients, task.id);
    return mapPatients(patients, (patient) => {
        if (patient.id !== task.patientId) {
            return patient.tasks.some((t) => t.id === task.id)
                ? { ...patient, tasks: patient.tasks.filter((t) => t.id !== task.id) }
                : patient;
        }
        const current = patient.tasks.find((t) => t.id === task.id);
        if (!current) return { ...patient, tasks: [...patient.tasks, task].sort(byCreation) };
        if (isSameTask(current, task)) return patient;
        return { ...patient, tasks: patient.tasks.map((t) => (t.id === task.id ? task : t)) };
    });
};

import type { CensusPatient, PatientTask } from '@/types/domain';

// Pure updates of one day of census. They return the same reference when nothing
// changes, so memoized cards do not render again.

/** A step that is already checked on screen but not yet confirmed by the server. */
export interface PendingStep {
    index: number;
    value: boolean;
}
export type PendingSteps = ReadonlyMap<string, PendingStep>;

export const setStep = (task: PatientTask, index: number, value: boolean): PatientTask => {
    if (task.steps[index]?.value === value || !task.steps[index]) return task;
    const steps = task.steps.map((step, i) => (i === index ? { ...step, value } : step));
    return { ...task, steps, isCompleted: steps.every((step) => step.value) };
};

/** Keeps unconfirmed steps when older data arrives from the server. */
export const applyPending = (task: PatientTask, pending: PendingSteps): PatientTask => {
    const step = pending.get(task.id);
    return step ? setStep(task, step.index, step.value) : task;
};

const mapPatients = (
    patients: CensusPatient[],
    change: (patient: CensusPatient) => CensusPatient,
): CensusPatient[] => {
    const next = patients.map(change);
    return next.some((patient, i) => patient !== patients[i]) ? next : patients;
};

export const patchPatient = (
    patients: CensusPatient[],
    patientId: string,
    patch: Partial<Pick<CensusPatient, 'bedNumber' | 'diagnosis'>>,
): CensusPatient[] =>
    mapPatients(patients, (patient) => (patient.id === patientId ? { ...patient, ...patch } : patient));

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

/** Puts a task where it belongs: in its patient, and only on its own day. */
export const upsertTask = (patients: CensusPatient[], task: PatientTask, day: string): CensusPatient[] => {
    if (task.dueDate !== day) return removeTask(patients, task.id);
    return mapPatients(patients, (patient) => {
        if (patient.id !== task.patientId) return patient;
        const current = patient.tasks.find((t) => t.id === task.id);
        if (!current) return { ...patient, tasks: [...patient.tasks, task].sort(byCreation) };
        if (isSameTask(current, task)) return patient;
        return { ...patient, tasks: patient.tasks.map((t) => (t.id === task.id ? task : t)) };
    });
};

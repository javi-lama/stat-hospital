import { addDays, formatDateForDB } from '@/lib/dateUtils';
import { buildInitialSteps, parseSteps } from '@/lib/taskMeta';
import type { Database, Json } from '@/types/database';
import type { PatientTask, TaskStep, TaskType, Workflow } from '@/types/domain';
import { assertUpdated, supabase } from './supabase';

export type TaskRow = Pick<
    Database['public']['Tables']['tasks']['Row'],
    'id' | 'patient_id' | 'description' | 'type' | 'is_completed' | 'steps' | 'due_date' | 'created_at' | 'deleted_at'
>;

const TASK_COLUMNS = 'id, patient_id, description, type, is_completed, steps, due_date, created_at, deleted_at';

export const mapTaskRow = (row: TaskRow): PatientTask => {
    const isCompleted = row.is_completed ?? false;
    return {
        id: row.id,
        patientId: row.patient_id,
        description: row.description.trim(),
        type: row.type,
        isCompleted,
        steps: parseSteps(row.steps, isCompleted),
        createdAt: row.created_at,
        dueDate: row.due_date,
    };
};

/** Active tasks of a ward on one day, oldest first. */
export const listTasks = async (wardId: string, dueDate: string, signal?: AbortSignal): Promise<PatientTask[]> => {
    let query = supabase
        .from('tasks')
        .select(TASK_COLUMNS)
        .eq('ward_id', wardId)
        .eq('due_date', dueDate)
        .is('deleted_at', null)
        .order('created_at');
    if (signal) query = query.abortSignal(signal);

    const { data, error } = await query;
    if (error) throw error;
    return data.map(mapTaskRow);
};

export interface NewTask {
    patientId: string;
    description: string;
    type: TaskType;
    workflow: Workflow;
    dueDate: string;
}

export const createTask = async (task: NewTask): Promise<PatientTask> => {
    const { data, error } = await supabase
        .from('tasks')
        .insert({
            patient_id: task.patientId,
            description: task.description,
            type: task.type,
            due_date: task.dueDate,
            steps: toJson(buildInitialSteps(task.workflow)),
        })
        .select(TASK_COLUMNS)
        .single();
    if (error) throw error;
    return mapTaskRow(data);
};

const updateTask = async (
    taskId: string,
    patch: Database['public']['Tables']['tasks']['Update'],
): Promise<PatientTask> => {
    const { data, error } = await supabase.from('tasks').update(patch).eq('id', taskId).select(TASK_COLUMNS).single();
    if (error) throw error;
    return mapTaskRow(data);
};

export const updateTaskSteps = (taskId: string, steps: TaskStep[]): Promise<PatientTask> =>
    updateTask(taskId, { steps: toJson(steps), is_completed: steps.every((step) => step.value) });

export const updateTaskDescription = (taskId: string, description: string): Promise<PatientTask> =>
    updateTask(taskId, { description });

export const restoreTask = (taskId: string): Promise<PatientTask> => updateTask(taskId, { deleted_at: null });

/** Soft delete. The date is a safety check: a task of another day is left alone. */
export const deleteTask = async (taskId: string, dueDate: string): Promise<void> => {
    const { data, error } = await supabase
        .from('tasks')
        .update({ deleted_at: new Date().toISOString() })
        .eq('id', taskId)
        .eq('due_date', dueDate)
        .select('id');
    if (error) throw error;
    assertUpdated(data, 'deleteTask');
};

export interface ClearedDay {
    wardId: string;
    dueDate: string;
    /** Shared by every task cleared together: identifies what to restore. */
    deletedAt: string;
    count: number;
}

/** Soft-deletes a ward's day in one statement: all of it or nothing. */
export const clearDay = async (wardId: string, dueDate: string): Promise<ClearedDay> => {
    const deletedAt = new Date().toISOString();
    const { count, error } = await supabase
        .from('tasks')
        .update({ deleted_at: deletedAt }, { count: 'exact' })
        .eq('ward_id', wardId)
        .eq('due_date', dueDate)
        .is('deleted_at', null);
    if (error) throw error;
    return { wardId, dueDate, deletedAt, count: count ?? 0 };
};

export const restoreDay = async ({ wardId, dueDate, deletedAt }: ClearedDay): Promise<void> => {
    const { error } = await supabase
        .from('tasks')
        .update({ deleted_at: null })
        .eq('ward_id', wardId)
        .eq('due_date', dueDate)
        .eq('deleted_at', deletedAt);
    if (error) throw error;
};

const taskKey = (task: PatientTask) => JSON.stringify([task.patientId, task.type, task.description]);

/** Pending tasks that the target day does not have yet. */
export const selectCarryOver = (previousDay: PatientTask[], targetDay: PatientTask[]): PatientTask[] => {
    const existing = new Set(targetDay.map(taskKey));
    return previousDay.filter((task) => !task.isCompleted && !existing.has(taskKey(task)));
};

/** Copies yesterday's pending tasks to the given day, keeping the steps already done. */
export const importPendingFromPreviousDay = async (
    wardId: string,
    activePatientIds: string[],
    date: Date,
): Promise<{ imported: number; alreadyThere: number }> => {
    const dueDate = formatDateForDB(date);
    const [previousDay, targetDay] = await Promise.all([
        listTasks(wardId, formatDateForDB(addDays(date, -1))),
        listTasks(wardId, dueDate),
    ]);

    // Beds removed since yesterday keep their tasks, but nobody would see a copy.
    const pending = previousDay.filter((task) => !task.isCompleted && activePatientIds.includes(task.patientId));
    const toImport = selectCarryOver(pending, targetDay);
    if (toImport.length > 0) {
        const { error } = await supabase.from('tasks').insert(toImport.map((task) => ({
            patient_id: task.patientId,
            description: task.description,
            type: task.type,
            steps: toJson(task.steps),
            due_date: dueDate,
        })));
        if (error) throw error;
    }
    return { imported: toImport.length, alreadyThere: pending.length - toImport.length };
};

function toJson(steps: TaskStep[]): Json {
    return steps.map(({ label, value }) => ({ label, value }));
}

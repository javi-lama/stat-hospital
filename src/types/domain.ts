export const TASK_TYPES = ['lab', 'imaging', 'consult', 'paperwork', 'procedure', 'supervision', 'admin'] as const;
export type TaskType = (typeof TASK_TYPES)[number];

export interface TaskStep {
    label: string;
    value: boolean;
}

export interface PatientTask {
    id: string;
    patientId: string;
    description: string;
    type: TaskType;
    isCompleted: boolean;
    /** Never empty: tasks stored without steps get a single one when read. */
    steps: TaskStep[];
    createdAt: string;
    /** Calendar day, YYYY-MM-DD. */
    dueDate: string;
}

export interface CensusPatient {
    id: string;
    bedNumber: string;
    diagnosis: string;
    status: 'stable' | 'critical' | 'discharge_ready';
    /** Active tasks of the selected day, oldest first. */
    tasks: PatientTask[];
}

export interface DailyTracking {
    evosDone: boolean;
    bhDone: boolean;
    assignedMd: string | null;
}

export interface Ward {
    id: string;
    name: string;
}

/** 1 check for simple tasks, 3 for the order → done → reviewed workflow. */
export type Workflow = 'clinical' | 'admin';

import type { TaskStep, TaskType, Workflow } from '@/types/domain';
import type { IconName } from '@/ui/iconNames';

interface TaskMeta {
    label: string;
    icon: IconName;
    /** Used in the handoff text, pasted into chat apps. */
    emoji: string;
    /** Order inside a bed in the handoff text. */
    priority: number;
}

export const TASK_META: Record<TaskType, TaskMeta> = {
    lab: { label: 'Lab', icon: 'science', emoji: '🧪', priority: 1 },
    imaging: { label: 'Imagen', icon: 'radiology', emoji: '🩻', priority: 2 },
    consult: { label: 'Consulta', icon: 'stethoscope', emoji: '🩺', priority: 3 },
    paperwork: { label: 'Papeleo', icon: 'description', emoji: '📋', priority: 4 },
    procedure: { label: 'Procedimiento', icon: 'healing', emoji: '🩹', priority: 5 },
    supervision: { label: 'Supervisión', icon: 'visibility', emoji: '👁️', priority: 6 },
    admin: { label: 'Administrativo', icon: 'assignment', emoji: '📝', priority: 7 },
};

const WORKFLOW_STEPS: Record<Workflow, string[]> = {
    clinical: ['Ordenado', 'Hecho', 'Revisado'],
    admin: ['Hecho'],
};

// Steps saved by earlier versions have English labels.
const LEGACY_STEP_LABELS: Record<string, string> = {
    Ordered: 'Ordenado',
    Done: 'Hecho',
    Reviewed: 'Revisado',
};

export const buildInitialSteps = (workflow: Workflow): TaskStep[] =>
    WORKFLOW_STEPS[workflow].map((label) => ({ label, value: false }));

const isStep = (value: unknown): value is TaskStep =>
    typeof value === 'object' && value !== null && 'label' in value && 'value' in value;

/** Reads the JSONB column. A task without steps gets one, so it can be checked off. */
export const parseSteps = (raw: unknown, isCompleted: boolean): TaskStep[] => {
    const steps = Array.isArray(raw) ? raw.filter(isStep) : [];
    if (steps.length === 0) return [{ label: 'Hecho', value: isCompleted }];
    return steps.map(({ label, value }) => ({ label: LEGACY_STEP_LABELS[label] ?? label, value: Boolean(value) }));
};

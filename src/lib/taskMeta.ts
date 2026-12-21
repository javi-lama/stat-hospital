import type { TaskStep, TaskType, Workflow } from '@/types/domain';
import type { IconName } from '@/ui/iconNames';

interface TaskMeta {
    label: string;
    icon: IconName;
    /** CSS color. Set it as --tone on an element, and use `text-(--tone)` inside. */
    tone: string;
    /** Used in the handoff text, pasted into chat apps. */
    emoji: string;
    /** Order inside a bed in the handoff text. */
    priority: number;
}

export const TASK_META: Record<TaskType, TaskMeta> = {
    lab: { label: 'Laboratorio', icon: 'science', tone: 'var(--color-lab)', emoji: '🧪', priority: 1 },
    imaging: { label: 'Imagen', icon: 'radiology', tone: 'var(--color-imaging)', emoji: '🩻', priority: 2 },
    consult: { label: 'Consulta', icon: 'stethoscope', tone: 'var(--color-consult)', emoji: '🩺', priority: 3 },
    paperwork: { label: 'Papeleo', icon: 'description', tone: 'var(--color-paperwork)', emoji: '📋', priority: 4 },
    procedure: { label: 'Procedimiento', icon: 'healing', tone: 'var(--color-procedure)', emoji: '🩹', priority: 5 },
    supervision: { label: 'Supervisión', icon: 'visibility', tone: 'var(--color-supervision)', emoji: '👁️', priority: 6 },
    admin: { label: 'Administrativo', icon: 'assignment', tone: 'var(--color-admin)', emoji: '📝', priority: 7 },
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

/** What is left to do, in words: "Ordenado, falta hacer". */
export const taskStatusText = (steps: TaskStep[]): string => {
    const missing = steps.findIndex((step) => !step.value);
    if (missing === -1) return 'Completa';
    if (steps.length === 1) return 'Pendiente';
    const isClinical = steps.length === WORKFLOW_STEPS.clinical.length
        && steps.every((step, i) => step.label === WORKFLOW_STEPS.clinical[i]);
    if (!isClinical) return `Falta: ${steps[missing]?.label}`;
    return ['Falta ordenar', 'Ordenado, falta hacer', 'Hecho, falta revisar'][missing] ?? 'Pendiente';
};

/** Splits pasted or multi-line task input into trimmed descriptions, stripping list bullets. */
export const parseTaskLines = (raw: string): string[] =>
    raw
        .split(/\r?\n/)
        .map((line) => line.replace(/^\s*[-*•]\s+/, '').trim())
        .filter((line) => line.length > 0);

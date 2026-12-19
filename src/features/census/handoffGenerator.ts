import { calculateTaskProgress } from '@/lib/progressUtils';
import { TASK_META } from '@/lib/taskMeta';
import type { CensusPatient, PatientTask } from '@/types/domain';

export type HandoffMode = 'all' | 'missing';

const taskLine = (task: PatientTask): string => {
    const steps = task.steps.map((step) => (step.value ? '✅' : '⬜️')).join('');
    return `- ${TASK_META[task.type].emoji} ${task.description} ${steps}`;
};

/** Shift handoff as chat-friendly text. Expects the patients in bed order. */
export const generateHandoffText = (patients: CensusPatient[], mode: HandoffMode): string =>
    patients
        .flatMap((patient) => {
            const tasks = patient.tasks
                .filter((task) => mode === 'all' || !task.isCompleted)
                .sort((a, b) => TASK_META[a.type].priority - TASK_META[b.type].priority);

            if (mode === 'missing') {
                if (tasks.length === 0) return [];
                return [[`*CAMA ${patient.bedNumber} – Tareas que faltan:*`, ...tasks.map(taskLine)].join('\n')];
            }
            const percentage = tasks.length === 0 ? 100 : calculateTaskProgress(tasks).percentage;
            return [[`*CAMA ${patient.bedNumber} – ${percentage}% completado*`, ...tasks.map(taskLine)].join('\n')];
        })
        .join('\n\n');

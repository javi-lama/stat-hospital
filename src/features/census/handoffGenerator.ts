import { calculateTaskProgress } from '@/lib/progressUtils';
import { TASK_META } from '@/lib/taskMeta';
import type { CensusPatient, DailyTracking, PatientTask } from '@/types/domain';

export type HandoffMode = 'all' | 'missing';

export interface HandoffOptions {
    wardName?: string;
    dateLabel?: string;
    includeDiagnosis?: boolean;
    tracking?: ReadonlyMap<string, DailyTracking>;
}

const taskLine = (task: PatientTask): string => {
    const steps = task.steps.map((step) => (step.value ? '✅' : '⬜️')).join('');
    return `- ${TASK_META[task.type].emoji} ${task.description} ${steps}`;
};

const trackingSummaryLines = (
    patientId: string,
    mode: HandoffMode,
    tracking?: ReadonlyMap<string, DailyTracking>,
): string[] => {
    if (!tracking) return [];
    const record = tracking.get(patientId);
    const bhDone = record?.bhDone ?? false;
    const evosDone = record?.evosDone ?? false;
    const md = record?.assignedMd?.trim();

    if (mode === 'missing') {
        const lines: string[] = [];
        if (!bhDone) lines.push('- 💧 Falta Balance Hídrico');
        if (!evosDone) lines.push('- 📋 Falta Evolución');
        return lines;
    }

    return [
        `- 💧 Balance: ${bhDone ? '✅' : '⬜️'} · Evolución: ${evosDone ? '✅' : '⬜️'}${md ? ` (${md})` : ''}`,
    ];
};

/** Shift handoff as chat-friendly text. Expects the patients in bed order. */
export const generateHandoffText = (
    patients: CensusPatient[],
    mode: HandoffMode,
    options?: HandoffOptions,
): string => {
    const body = patients
        .flatMap((patient) => {
            const tasks = patient.tasks
                .filter((task) => mode === 'all' || !task.isCompleted)
                .sort((a, b) => TASK_META[a.type].priority - TASK_META[b.type].priority);
            const trackingLines = trackingSummaryLines(patient.id, mode, options?.tracking);

            const diag = options?.includeDiagnosis && patient.diagnosis.trim()
                ? ` (${patient.diagnosis.trim()})`
                : '';
            const statusTag = options?.includeDiagnosis && patient.status === 'discharge_ready'
                ? ' [Posible alta]'
                : '';

            if (mode === 'missing') {
                if (tasks.length === 0 && trackingLines.length === 0) return [];
                const title = tasks.length > 0 ? 'Tareas que faltan' : 'Pendientes';
                return [[`*CAMA ${patient.bedNumber}${diag}${statusTag} – ${title}:*`, ...tasks.map(taskLine), ...trackingLines].join('\n')];
            }

            const percentage = tasks.length === 0 ? 100 : calculateTaskProgress(tasks).percentage;
            return [[`*CAMA ${patient.bedNumber}${diag}${statusTag} – ${percentage}% completado*`, ...tasks.map(taskLine), ...trackingLines].join('\n')];
        })
        .join('\n\n');

    if (!body) return '';
    if (!options?.wardName) return body;
    const datePart = options.dateLabel ? ` – ${options.dateLabel}` : '';
    return `*ENTREGA ${options.wardName.toUpperCase()}${datePart}*\n\n${body}`;
};

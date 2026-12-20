import type { PatientTask } from '@/types/domain';

export interface ProgressStats {
    percentage: number;
    completedSteps: number;
    totalSteps: number;
}

export const percent = (part: number, total: number): number =>
    total === 0 ? 0 : Math.round((part / total) * 100);

/** From red at 0% through yellow at 50% to light green at 100%. */
export const progressColor = (percentage: number): string => {
    const [from, to, share] = percentage <= 50
        ? ['low', 'mid', percentage * 2]
        : ['mid', 'high', (percentage - 50) * 2];
    return `color-mix(in oklch, var(--color-progress-${to}) ${share}%, var(--color-progress-${from}))`;
};

export const calculateTaskProgress = (tasks: PatientTask[]): ProgressStats => {
    const steps = tasks.flatMap((task) => task.steps);
    const completedSteps = steps.filter((step) => step.value).length;
    return { percentage: percent(completedSteps, steps.length), completedSteps, totalSteps: steps.length };
};

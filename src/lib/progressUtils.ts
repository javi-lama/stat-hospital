import type { PatientTask } from '@/types/domain';

export interface ProgressStats {
    percentage: number;
    completedSteps: number;
    totalSteps: number;
}

export const percent = (part: number, total: number): number =>
    total === 0 ? 0 : Math.round((part / total) * 100);

export const calculateTaskProgress = (tasks: PatientTask[]): ProgressStats => {
    const steps = tasks.flatMap((task) => task.steps);
    const completedSteps = steps.filter((step) => step.value).length;
    return { percentage: percent(completedSteps, steps.length), completedSteps, totalSteps: steps.length };
};

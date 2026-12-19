import type { PatientTask } from '@/types/domain';

export interface ProgressStats {
    percentage: number;
    completedSteps: number;
    totalSteps: number;
    bgClass: string;
    textClass: string;
}

// Full class names, so Tailwind can find them.
const LEVELS = [
    { upTo: 20, bgClass: 'bg-red-500', textClass: 'text-red-500' },
    { upTo: 40, bgClass: 'bg-orange-500', textClass: 'text-orange-500' },
    { upTo: 60, bgClass: 'bg-yellow-500', textClass: 'text-yellow-500' },
    { upTo: 80, bgClass: 'bg-lime-500', textClass: 'text-lime-500' },
];
const COMPLETE = { bgClass: 'bg-green-500', textClass: 'text-green-500' };

export const percent = (part: number, total: number): number =>
    total === 0 ? 0 : Math.round((part / total) * 100);

export const calculateTaskProgress = (tasks: PatientTask[]): ProgressStats => {
    const steps = tasks.flatMap((task) => task.steps);
    const completedSteps = steps.filter((step) => step.value).length;
    const percentage = percent(completedSteps, steps.length);
    const { bgClass, textClass } = LEVELS.find((level) => percentage <= level.upTo) ?? COMPLETE;

    return { percentage, completedSteps, totalSteps: steps.length, bgClass, textClass };
};

import { useMemo, useState } from 'react';
import type { PatientTask, TaskType } from '@/types/domain';

export type TaskFilter = (task: PatientTask) => boolean;

/** "Focus mode": pending tasks and categories. Categories add up; none means all of them. */
export function useCensusFilters() {
    const [isPendingOnly, setIsPendingOnly] = useState(false);
    const [types, setTypes] = useState<ReadonlySet<TaskType>>(new Set());
    const activeCount = types.size + (isPendingOnly ? 1 : 0);

    /** null when no filter is active. Stable, so that memoized cards do not render again. */
    const matches = useMemo<TaskFilter | null>(() => {
        if (activeCount === 0) return null;
        return (task) => (!isPendingOnly || !task.isCompleted) && (types.size === 0 || types.has(task.type));
    }, [activeCount, isPendingOnly, types]);

    const toggleType = (type: TaskType) => setTypes((prev) => {
        const next = new Set(prev);
        if (!next.delete(type)) next.add(type);
        return next;
    });

    return { isPendingOnly, togglePendingOnly: () => setIsPendingOnly(!isPendingOnly), types, toggleType, activeCount, matches };
}

export type CensusFilters = ReturnType<typeof useCensusFilters>;

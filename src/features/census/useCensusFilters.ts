import { useCallback, useMemo, useState } from 'react';
import type { PatientTask, TaskType } from '@/types/domain';

export type TaskFilter = (task: PatientTask) => boolean;

const NOTHING_KEPT: ReadonlySet<string> = new Set();

/** Pending tasks, of every category or only of some. Categories add up; none means all of them. */
export function useCensusFilters() {
    const [isPendingOnly, setIsPendingOnly] = useState(false);
    const [types, setTypes] = useState<ReadonlySet<TaskType>>(new Set());
    /** Tasks completed while filtering. They stay until the filter changes: nothing vanishes under the finger. */
    const [kept, setKept] = useState(NOTHING_KEPT);
    const activeCount = types.size + (isPendingOnly ? 1 : 0);

    /** null when no filter is active. Stable, so that memoized cards do not render again. */
    const matches = useMemo<TaskFilter | null>(() => {
        if (activeCount === 0) return null;
        return (task) => (!task.isCompleted || kept.has(task.id)) && (types.size === 0 || types.has(task.type));
    }, [activeCount, types, kept]);

    const toggleType = (type: TaskType) => {
        setKept(NOTHING_KEPT);
        setTypes((prev) => {
            const next = new Set(prev);
            if (!next.delete(type)) next.add(type);
            return next;
        });
    };

    const togglePendingOnly = () => {
        setKept(NOTHING_KEPT);
        setIsPendingOnly((prev) => !prev);
    };

    const clear = () => {
        setKept(NOTHING_KEPT);
        setTypes(new Set());
        setIsPendingOnly(false);
    };

    /** Keeps a task in view after completing it. */
    const keep = useCallback((taskId: string) => {
        setKept((prev) => (prev.has(taskId) ? prev : new Set(prev).add(taskId)));
    }, []);

    return { isPendingOnly, togglePendingOnly, types, toggleType, activeCount, matches, clear, keep };
}

export type CensusFilters = ReturnType<typeof useCensusFilters>;

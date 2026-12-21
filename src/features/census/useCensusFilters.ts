import { useCallback, useMemo, useState } from 'react';
import type { CensusPatient, PatientTask, TaskType } from '@/types/domain';

export type TaskFilter = (task: PatientTask) => boolean;

const NOTHING_KEPT: ReadonlySet<string> = new Set();

export const normalizeSearch = (text: string): string =>
    text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();

/** Pending tasks, of every category or only of some, plus discharge-ready beds and text search. */
export function useCensusFilters() {
    const [isPendingOnly, setIsPendingOnly] = useState(false);
    const [isDischargeOnly, setIsDischargeOnly] = useState(false);
    const [types, setTypes] = useState<ReadonlySet<TaskType>>(new Set());
    const [query, setQuery] = useState('');
    /** Tasks completed while filtering. They stay until the filter changes: nothing vanishes under the finger. */
    const [kept, setKept] = useState(NOTHING_KEPT);

    const normalizedQuery = normalizeSearch(query);
    const taskFilterCount = types.size + (isPendingOnly ? 1 : 0);
    const activeCount = taskFilterCount + (isDischargeOnly ? 1 : 0) + (normalizedQuery ? 1 : 0);

    /** null when no task-level chip filter is active. Stable, so that memoized cards do not render again. */
    const matches = useMemo<TaskFilter | null>(() => {
        if (taskFilterCount === 0) return null;
        return (task) => (!task.isCompleted || kept.has(task.id)) && (types.size === 0 || types.has(task.type));
    }, [taskFilterCount, types, kept]);

    const matchesWithQuery = useMemo<TaskFilter | null>(() => {
        if (!normalizedQuery) return matches;
        return (task) =>
            (!matches || matches(task))
            && (kept.has(task.id) || normalizeSearch(task.description).includes(normalizedQuery));
    }, [matches, normalizedQuery, kept]);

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

    const toggleDischargeOnly = () => {
        setKept(NOTHING_KEPT);
        setIsDischargeOnly((prev) => !prev);
    };

    const updateQuery = (nextQuery: string) => {
        setKept(NOTHING_KEPT);
        setQuery(nextQuery);
    };

    const clear = () => {
        setKept(NOTHING_KEPT);
        setTypes(new Set());
        setIsPendingOnly(false);
        setIsDischargeOnly(false);
        setQuery('');
    };

    /** Keeps a task in view after completing it. */
    const keep = useCallback((taskId: string) => {
        setKept((prev) => (prev.has(taskId) ? prev : new Set(prev).add(taskId)));
    }, []);

    return {
        isPendingOnly,
        togglePendingOnly,
        isDischargeOnly,
        toggleDischargeOnly,
        types,
        toggleType,
        query,
        setQuery: updateQuery,
        normalizedQuery,
        activeCount,
        matches,
        matchesWithQuery,
        clear,
        keep,
    };
}

export type CensusFilters = ReturnType<typeof useCensusFilters>;

/** Filters beds and tasks consistently while keeping stable TaskFilter references for PatientCard memoization. */
export const filterCensusPatients = (
    patients: CensusPatient[],
    filters: Pick<CensusFilters, 'isDischargeOnly' | 'normalizedQuery' | 'matches' | 'matchesWithQuery'>,
): Array<{ patient: CensusPatient; taskFilter: TaskFilter | null }> => {
    const result: Array<{ patient: CensusPatient; taskFilter: TaskFilter | null }> = [];
    for (const patient of patients) {
        if (filters.isDischargeOnly && patient.status !== 'discharge_ready') continue;
        if (!filters.normalizedQuery) {
            if (filters.matches && !patient.tasks.some(filters.matches)) continue;
            result.push({ patient, taskFilter: filters.matches });
            continue;
        }
        const bedOrDiagMatches = normalizeSearch(patient.bedNumber).includes(filters.normalizedQuery)
            || normalizeSearch(patient.diagnosis).includes(filters.normalizedQuery);
        if (bedOrDiagMatches) {
            if (filters.matches && !patient.tasks.some(filters.matches)) continue;
            result.push({ patient, taskFilter: filters.matches });
            continue;
        }
        if (filters.matchesWithQuery && patient.tasks.some(filters.matchesWithQuery)) {
            result.push({ patient, taskFilter: filters.matchesWithQuery });
        }
    }
    return result;
};

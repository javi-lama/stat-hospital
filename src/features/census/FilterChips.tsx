import type { CSSProperties } from 'react';
import { TASK_META } from '@/lib/taskMeta';
import { TASK_TYPES, type CensusPatient } from '@/types/domain';
import { Icon } from '@/ui/Icon';
import type { IconName } from '@/ui/iconNames';
import type { CensusFilters } from './useCensusFilters';

interface ChipProps {
    icon: IconName;
    label: string;
    count: number;
    tone: string;
    isSelected: boolean;
    onToggle: () => void;
}

function Chip({ icon, label, count, tone, isSelected, onToggle }: ChipProps) {
    return (
        <button
            type="button"
            aria-pressed={isSelected}
            onClick={onToggle}
            style={{ '--tone': tone } as CSSProperties}
            className="group press flex min-h-11 shrink-0 items-center gap-2 rounded-[14px] bg-card pr-4 pl-3 font-medium shadow-card aria-pressed:bg-(--tone) aria-pressed:text-card"
        >
            <Icon name={icon} size={22} className="text-(--tone) group-aria-pressed:text-card" />
            {label}
            <b className="tabular-nums">{count}</b>
        </button>
    );
}

/** How many tasks are pending, by category. Each count is also a filter, and they add up. */
export function FilterChips({ patients, filters }: { patients: CensusPatient[]; filters: CensusFilters }) {
    const pending = patients.flatMap((patient) => patient.tasks).filter((task) => !task.isCompleted);
    const chips = TASK_TYPES
        .map((type) => ({ type, count: pending.filter((task) => task.type === type).length }))
        .filter(({ type, count }) => count > 0 || filters.types.has(type));

    if (pending.length === 0 && filters.activeCount === 0) return null;

    return (
        <div
            role="group"
            aria-label="Filtrar tareas pendientes"
            className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-0.5 pb-4 [scrollbar-width:none] sm:-mx-5 sm:px-5"
        >
            <Chip
                icon="checklist"
                label="Pendientes"
                count={pending.length}
                tone="var(--color-primary)"
                isSelected={filters.isPendingOnly}
                onToggle={() => {
                    const wasSelected = filters.isPendingOnly;
                    filters.clear();
                    if (!wasSelected) filters.togglePendingOnly();
                }}
            />
            {chips.map(({ type, count }) => (
                <Chip
                    key={type}
                    icon={TASK_META[type].icon}
                    label={TASK_META[type].label}
                    count={count}
                    tone={TASK_META[type].tone}
                    isSelected={filters.types.has(type)}
                    onToggle={() => {
                        if (filters.isPendingOnly) filters.togglePendingOnly();
                        filters.toggleType(type);
                    }}
                />
            ))}
        </div>
    );
}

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

/** Search bar plus pending, discharge-ready, and category filter chips. */
export function FilterChips({ patients, filters }: { patients: CensusPatient[]; filters: CensusFilters }) {
    if (patients.length === 0 && filters.activeCount === 0) return null;

    const pending = patients.flatMap((patient) => patient.tasks).filter((task) => !task.isCompleted);
    const dischargeCount = patients.filter((patient) => patient.status === 'discharge_ready').length;
    const chips = TASK_TYPES
        .map((type) => ({ type, count: pending.filter((task) => task.type === type).length }))
        .filter(({ type, count }) => count > 0 || filters.types.has(type));
    const hasChips = pending.length > 0 || dischargeCount > 0 || filters.isPendingOnly || filters.isDischargeOnly || filters.types.size > 0;

    return (
        <div className="space-y-2.5 pt-1 pb-3.5">
            <div className="relative">
                <Icon name="search" size={20} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-muted" />
                <input
                    id="census-search"
                    type="search"
                    value={filters.query}
                    onChange={(event) => filters.setQuery(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key !== 'Escape') return;
                        if (filters.query) filters.setQuery('');
                        else event.currentTarget.blur();
                    }}
                    placeholder="Buscar cama, diagnóstico o tarea"
                    aria-label="Buscar cama, diagnóstico o tarea"
                    className="h-11 w-full rounded-[14px] bg-card pr-10 pl-10.5 text-base shadow-card placeholder:text-muted [&::-webkit-search-cancel-button]:hidden"
                />
                {filters.query && (
                    <button
                        type="button"
                        aria-label="Limpiar búsqueda"
                        onClick={() => filters.setQuery('')}
                        className="press absolute top-1/2 right-1.5 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-fill hover:text-ink"
                    >
                        <Icon name="close" size={18} />
                    </button>
                )}
            </div>

            {hasChips && (
                <div
                    role="group"
                    aria-label="Filtrar camas y tareas"
                    className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-1.5 pb-0.5 [scrollbar-width:none] sm:-mx-5 sm:px-5"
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
                    {(dischargeCount > 0 || filters.isDischargeOnly) && (
                        <Chip
                            icon="door_open"
                            label="Posible alta"
                            count={dischargeCount}
                            tone="var(--color-discharge)"
                            isSelected={filters.isDischargeOnly}
                            onToggle={filters.toggleDischargeOnly}
                        />
                    )}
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
            )}
        </div>
    );
}

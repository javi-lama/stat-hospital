import { useId, useMemo, useState } from 'react';
import { WardDayGate } from '@/features/WardDayGate';
import { useWorkspace } from '@/layout/useWorkspace';
import { cn } from '@/lib/cn';
import { formatDateForDB } from '@/lib/dateUtils';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { GRID_CLASS, TrackingRow } from './TrackingRow';
import { TrackingStat } from './TrackingStat';
import { EMPTY_TRACKING, useEvosBh } from './useEvosBh';

export function EvosBhTracker() {
    const { ward, selectedDate, isToday, census } = useWorkspace();
    const day = formatDateForDB(selectedDate);
    const { tracking, remoteMarks, hasFailed, connection, reload, setField, importAssignments } = useEvosBh(ward.id, day);
    const { patients } = census;
    const datalistId = useId();
    const [assigneeFilter, setAssigneeFilter] = useState<'all' | 'unassigned' | string>('all');
    const [isImporting, setIsImporting] = useState(false);

    const { assignees, unassignedCount } = useMemo(() => {
        const counts = new Map<string, number>();
        let unassigned = 0;
        for (const patient of patients) {
            const md = tracking?.get(patient.id)?.assignedMd?.trim();
            if (!md) unassigned += 1;
            else counts.set(md, (counts.get(md) ?? 0) + 1);
        }
        const sorted = [...counts.entries()].sort(([a], [b]) => a.localeCompare(b, 'es'));
        return { assignees: sorted, unassignedCount: unassigned };
    }, [patients, tracking]);

    const activeFilter = assigneeFilter === 'all'
        || (assigneeFilter === 'unassigned' && unassignedCount > 0)
        || assignees.some(([name]) => name === assigneeFilter)
        ? assigneeFilter
        : 'all';

    const visiblePatients = useMemo(() => {
        if (activeFilter === 'all') return patients;
        return patients.filter((patient) => {
            const md = tracking?.get(patient.id)?.assignedMd?.trim() ?? '';
            return activeFilter === 'unassigned' ? md === '' : md === activeFilter;
        });
    }, [patients, tracking, activeFilter]);

    const count = (field: 'bhDone' | 'evosDone') =>
        visiblePatients.filter((patient) => tracking?.get(patient.id)?.[field]).length;

    const runImport = async () => {
        setIsImporting(true);
        await importAssignments();
        setIsImporting(false);
    };

    return (
        <WardDayGate
            isLoaded={tracking !== undefined && census.isLoaded}
            hasFailed={hasFailed || census.hasFailed}
            connection={connection === 'offline' || census.connection === 'offline' ? 'offline' : connection}
            onReload={async () => {
                await Promise.all([reload(), census.reload()]);
            }}
            loadingText="Cargando evoluciones"
        >
            <div className="mx-auto max-w-270">
                <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 pt-3 pb-4 sm:pt-4.5">
                    <div>
                        <h1 className="page-title">Evoluciones</h1>
                        <p className="mt-1 text-muted">En historia clínica</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-5 sm:gap-7">
                        {isToday && patients.length > 0 && (
                            <Button onClick={() => void runImport()} disabled={isImporting} aria-label="Copiar encargados de ayer">
                                <Icon name={isImporting ? 'sync' : 'redo'} size={20} className={cn(isImporting && 'animate-spin')} />
                                <span className="hidden sm:inline">Traer encargados</span>
                            </Button>
                        )}
                        {visiblePatients.length > 0 && (
                            <div className="flex gap-7">
                                <TrackingStat name="Balances" done={count('bhDone')} total={visiblePatients.length} />
                                <TrackingStat name="Evoluciones" done={count('evosDone')} total={visiblePatients.length} />
                            </div>
                        )}
                    </div>
                </header>

                {assignees.length > 0 && (
                    <div
                        role="group"
                        aria-label="Filtrar por encargado"
                        className="-mx-4 flex gap-2 overflow-x-auto px-4 pt-1 pb-3.5 [scrollbar-width:none] sm:-mx-5 sm:px-5"
                    >
                        <button
                            type="button"
                            aria-pressed={activeFilter === 'all'}
                            onClick={() => setAssigneeFilter('all')}
                            className="press flex min-h-10 shrink-0 items-center gap-1.5 rounded-[13px] bg-card px-3.5 text-sm font-medium shadow-card aria-pressed:bg-primary aria-pressed:text-on-primary"
                        >
                            Todos <b className="tabular-nums">{patients.length}</b>
                        </button>
                        {unassignedCount > 0 && (
                            <button
                                type="button"
                                aria-pressed={activeFilter === 'unassigned'}
                                onClick={() => setAssigneeFilter(activeFilter === 'unassigned' ? 'all' : 'unassigned')}
                                className="press flex min-h-10 shrink-0 items-center gap-1.5 rounded-[13px] bg-card px-3.5 text-sm font-medium shadow-card aria-pressed:bg-primary aria-pressed:text-on-primary"
                            >
                                Sin encargado <b className="tabular-nums">{unassignedCount}</b>
                            </button>
                        )}
                        {assignees.map(([name, total]) => (
                            <button
                                key={name}
                                type="button"
                                aria-pressed={activeFilter === name}
                                onClick={() => setAssigneeFilter(activeFilter === name ? 'all' : name)}
                                className="group press flex min-h-10 shrink-0 items-center gap-1.5 rounded-[13px] bg-card px-3.5 text-sm font-medium shadow-card aria-pressed:bg-primary aria-pressed:text-on-primary"
                            >
                                <Icon name="person" size={18} className="text-primary group-aria-pressed:text-on-primary" />
                                {name} <b className="tabular-nums">{total}</b>
                            </button>
                        ))}
                    </div>
                )}

                <datalist id={datalistId}>
                    {assignees.map(([name]) => (
                        <option key={name} value={name} />
                    ))}
                </datalist>

                {patients.length === 0 ? (
                    <div className="py-14 text-center text-muted">
                        <Icon name="bed" size={38} />
                        <p className="mt-2 text-xl font-bold text-ink">Sin camas</p>
                        <p className="mt-1">Añádelas desde Tareas.</p>
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-[20px] bg-card shadow-card">
                        <div aria-hidden="true" className={cn(GRID_CLASS, 'py-2 text-center text-xs font-semibold text-muted lg:hidden')}>
                            <span />
                            <span className="max-sm:hidden" />
                            <span>Balance</span>
                            <span>Evolución</span>
                        </div>
                        <ul className="divide-y divide-separator max-lg:border-t max-lg:border-separator">
                            {visiblePatients.map(({ id, bedNumber, diagnosis }) => (
                                <TrackingRow
                                    key={`${day}|${id}`} // a draft never moves to another day
                                    patientId={id}
                                    bedNumber={bedNumber}
                                    diagnosis={diagnosis}
                                    tracking={tracking?.get(id) ?? EMPTY_TRACKING}
                                    listId={datalistId}
                                    remoteMarkKey={remoteMarks.get(id)}
                                    setField={setField}
                                />
                            ))}
                        </ul>
                    </div>
                )}
            </div>
        </WardDayGate>
    );
}

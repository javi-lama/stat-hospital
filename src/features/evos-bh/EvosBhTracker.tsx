import { WardDayGate } from '@/features/WardDayGate';
import { useWorkspace } from '@/layout/useWorkspace';
import { cn } from '@/lib/cn';
import { formatDateForDB } from '@/lib/dateUtils';
import { Icon } from '@/ui/Icon';
import { GRID_CLASS, TrackingRow } from './TrackingRow';
import { TrackingStat } from './TrackingStat';
import { EMPTY_TRACKING, useEvosBh } from './useEvosBh';

export function EvosBhTracker() {
    const { ward, selectedDate, census } = useWorkspace();
    const day = formatDateForDB(selectedDate);
    const { tracking, hasFailed, connection, reload, setField } = useEvosBh(ward.id, day);
    const { patients } = census;

    const count = (field: 'bhDone' | 'evosDone') =>
        patients.filter((patient) => tracking?.get(patient.id)?.[field]).length;

    return (
        <WardDayGate
            isLoaded={tracking !== undefined && census.isLoaded}
            hasFailed={hasFailed || census.hasFailed}
            connection={connection === 'offline' || census.connection === 'offline' ? 'offline' : connection}
            onReload={async () => {
                await Promise.all([reload(), census.reload()]);
            }}
            loadingText="Cargando EVOS y BH"
        >
            <div className="mx-auto max-w-270">
                <header className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 pt-3 pb-4 sm:pt-4.5">
                    <div>
                        <h1 className="page-title">EVOS y BH</h1>
                        <p className="mt-1 text-muted">En historia clínica</p>
                    </div>
                    {patients.length > 0 && (
                        <div className="flex gap-7">
                            <TrackingStat name="Balances" done={count('bhDone')} total={patients.length} />
                            <TrackingStat name="Evoluciones" done={count('evosDone')} total={patients.length} />
                        </div>
                    )}
                </header>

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
                            {patients.map(({ id, bedNumber, diagnosis }) => (
                                <TrackingRow
                                    key={`${day}|${id}`} // a draft never moves to another day
                                    patientId={id}
                                    bedNumber={bedNumber}
                                    diagnosis={diagnosis}
                                    tracking={tracking?.get(id) ?? EMPTY_TRACKING}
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

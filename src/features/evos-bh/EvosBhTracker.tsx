import { WardDayGate } from '@/features/WardDayGate';
import { useWorkspace } from '@/layout/useWorkspace';
import { cn } from '@/lib/cn';
import { formatDateForDB } from '@/lib/dateUtils';
import { Icon } from '@/ui/Icon';
import { GRID_CLASS, TrackingRow } from './TrackingRow';
import { TrackingStatCard } from './TrackingStatCard';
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
            loadingText="Cargando EVOS & BH..."
        >
            <div className="flex flex-col xl:flex-row-reverse gap-4 xl:gap-6 xl:items-start">
                <div className="grid grid-cols-2 xl:grid-cols-1 gap-3 xl:gap-6 xl:w-80 shrink-0">
                    <TrackingStatCard
                        name="Balances"
                        title="% Balances Completos"
                        doneLabel="Listos"
                        icon="water_drop"
                        done={count('bhDone')}
                        total={patients.length}
                    />
                    <TrackingStatCard
                        name="Evoluciones"
                        title="% Evoluciones Listas"
                        doneLabel="Listas"
                        icon="assignment"
                        done={count('evosDone')}
                        total={patients.length}
                    />
                </div>

                <div className="flex-1 min-w-0 bg-white rounded-xl shadow-sm border border-border-light overflow-hidden">
                    <div className={cn(GRID_CLASS, 'items-center py-3 bg-slate-50 border-b border-border-light text-[10px] md:text-xs font-bold text-slate-500 uppercase tracking-wider text-center')}>
                        <div>Cama</div>
                        <div className="hidden md:block text-left">Diagnóstico</div>
                        <div>Balance en HC</div>
                        <div>Evolución en HC</div>
                        <div>Encargado</div>
                    </div>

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

                    {patients.length === 0 && (
                        <div className="px-4 py-12 text-center">
                            <Icon name="bed" className="text-slate-300 mb-2" />
                            <p className="text-sm text-slate-400">No hay pacientes en este servicio</p>
                        </div>
                    )}
                </div>
            </div>
        </WardDayGate>
    );
}

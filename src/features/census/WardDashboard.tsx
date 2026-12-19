import { useState } from 'react';
import { WardDayGate } from '@/features/WardDayGate';
import { useWorkspace } from '@/layout/useWorkspace';
import { Icon } from '@/ui/Icon';
import { MAX_BEDS, nextBedNumber } from './beds';
import { CensusStatsGrid } from './CensusStatsGrid';
import { CensusToolbar } from './CensusToolbar';
import { PatientCard } from './PatientCard';
import { useCensusFilters } from './useCensusFilters';

export function WardDashboard() {
    const workspace = useWorkspace();
    const { patients, actions, isLoaded, hasFailed, connection, reload } = workspace.census;
    const filters = useCensusFilters();
    const [isConfigMode, setIsConfigMode] = useState(false);
    const [isAddingBed, setIsAddingBed] = useState(false);

    const toggleConfigMode = () => {
        if (isConfigMode && document.activeElement instanceof HTMLInputElement) {
            document.activeElement.blur();
        }
        setIsConfigMode(!isConfigMode);
    };

    const addBed = async () => {
        setIsAddingBed(true);
        await actions.addBed(nextBedNumber(patients));
        setIsAddingBed(false);
    };

    return (
        <WardDayGate
            isLoaded={isLoaded}
            hasFailed={hasFailed}
            connection={connection}
            onReload={reload}
            loadingText="Cargando Censo..."
        >
            <CensusStatsGrid patients={patients} />
            <CensusToolbar
                workspace={workspace}
                filters={filters}
                isConfigMode={isConfigMode}
                onToggleConfigMode={toggleConfigMode}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-3 gap-6 pb-20 p-1">
                {patients.map((patient) => (
                    <PatientCard
                        key={patient.id}
                        patient={patient}
                        actions={actions}
                        matches={filters.matches}
                        isConfigMode={isConfigMode}
                    />
                ))}

                {patients.length === 0 && !isConfigMode && (
                    <p className="col-span-full py-12 text-center text-sm text-slate-400">
                        No hay camas en este servicio. Añádelas con «Editar Camas».
                    </p>
                )}

                {isConfigMode && (
                    <button
                        type="button"
                        onClick={() => void addBed()}
                        disabled={isAddingBed || patients.length >= MAX_BEDS}
                        className="bg-white/50 rounded-xl shadow-sm border-2 border-dashed border-primary/30 hover:border-primary hover:bg-primary/5 p-5 flex flex-col items-center justify-center min-h-[200px] group transition-all disabled:opacity-50 disabled:pointer-events-none"
                    >
                        <span className="size-16 rounded-full bg-primary/10 flex items-center justify-center mb-3 group-hover:scale-110 transition-transform">
                            <Icon name="add" className="text-primary" />
                        </span>
                        <span className="text-lg font-bold text-primary">Añadir Cama</span>
                        <span className="text-xs text-secondary mt-1">Capacidad: {patients.length}/{MAX_BEDS}</span>
                    </button>
                )}
            </div>
        </WardDayGate>
    );
}

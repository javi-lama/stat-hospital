import { useMemo, useState } from 'react';
import { WardDayGate } from '@/features/WardDayGate';
import { useWorkspace } from '@/layout/useWorkspace';
import { Icon } from '@/ui/Icon';
import { MAX_BEDS, nextBedNumber } from './beds';
import { CensusToolbar } from './CensusToolbar';
import { FilterChips } from './FilterChips';
import { PatientCard } from './PatientCard';
import type { CensusActions } from './useCensus';
import { useCensusFilters } from './useCensusFilters';

export function WardDashboard() {
    const workspace = useWorkspace();
    const { patients, marks, actions, isLoaded, hasFailed, connection, reload } = workspace.census;
    const filters = useCensusFilters();
    const [isConfigMode, setIsConfigMode] = useState(false);
    const [isAddingBed, setIsAddingBed] = useState(false);
    const { keep } = filters;
    const matches = isConfigMode ? null : filters.matches;
    const visiblePatients = matches ? patients.filter((patient) => patient.tasks.some(matches)) : patients;

    const cardActions = useMemo<CensusActions>(() => ({
        ...actions,
        toggleStep: (task, index) => {
            keep(task.id);
            return actions.toggleStep(task, index);
        },
    }), [actions, keep]);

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
            loadingText="Cargando censo"
        >
            <CensusToolbar workspace={workspace} isConfigMode={isConfigMode} onToggleConfigMode={toggleConfigMode} />
            {!isConfigMode && <FilterChips patients={patients} filters={filters} />}

            <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,350px),1fr))] items-start gap-3 sm:gap-4">
                {visiblePatients.map((patient) => (
                    <PatientCard
                        key={patient.id}
                        patient={patient}
                        actions={cardActions}
                        matches={matches}
                        marks={marks.get(patient.id)}
                        isConfigMode={isConfigMode}
                        onAddTask={workspace.openNewTask}
                    />
                ))}

                {visiblePatients.length === 0 && !isConfigMode && (
                    <div className="col-span-full py-14 text-center text-muted">
                        <Icon name={patients.length === 0 ? 'bed' : 'check'} size={38} />
                        <p className="mt-2 text-xl font-bold text-ink">{patients.length === 0 ? 'Sin camas' : 'Nada pendiente'}</p>
                        <p className="mt-1">
                            {patients.length === 0
                                ? 'Añádelas desde «Más opciones», en «Editar camas».'
                                : 'No quedan tareas con este filtro.'}
                        </p>
                    </div>
                )}

                {isConfigMode && (
                    <button
                        type="button"
                        onClick={() => void addBed()}
                        disabled={isAddingBed || patients.length >= MAX_BEDS}
                        className="press flex min-h-29 flex-col items-center justify-center gap-1 rounded-[20px] border-2 border-dashed border-fill-strong font-semibold text-primary hover:bg-primary-soft disabled:pointer-events-none disabled:opacity-45"
                    >
                        <Icon name="add" />
                        Añadir cama
                    </button>
                )}
            </div>
        </WardDayGate>
    );
}

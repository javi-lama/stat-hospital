import { useCallback, useMemo, useState } from 'react';
import { WardDayGate } from '@/features/WardDayGate';
import { useWorkspace } from '@/layout/useWorkspace';
import type { CensusPatient, PatientTask } from '@/types/domain';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Icon } from '@/ui/Icon';
import { MAX_BEDS, nextBedNumber } from './beds';
import { CensusToolbar } from './CensusToolbar';
import { EditTaskSheet } from './EditTaskSheet';
import { FilterChips } from './FilterChips';
import { MoveBedSheet } from './MoveBedSheet';
import { PatientCard } from './PatientCard';
import type { CensusActions } from './useCensus';
import { filterCensusPatients, useCensusFilters } from './useCensusFilters';

export function WardDashboard() {
    const workspace = useWorkspace();
    const { patients, marks, actions, isLoaded, hasFailed, connection, reload } = workspace.census;
    const filters = useCensusFilters();
    const [isConfigMode, setIsConfigMode] = useState(false);
    const [isAddingBed, setIsAddingBed] = useState(false);
    const [editTarget, setEditTarget] = useState<{ anchor: DOMRect; task: PatientTask; bedNumber: string } | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<PatientTask | null>(null);
    const [moveTarget, setMoveTarget] = useState<{ anchor: DOMRect; patient: CensusPatient } | null>(null);
    const { keep } = filters;

    const visibleEntries = useMemo(
        () => (isConfigMode
            ? patients.map((patient) => ({ patient, taskFilter: null }))
            : filterCensusPatients(patients, filters)),
        [isConfigMode, patients, filters],
    );

    const cardActions = useMemo<CensusActions>(() => ({
        ...actions,
        toggleStep: (task, index) => {
            keep(task.id);
            return actions.toggleStep(task, index);
        },
    }), [actions, keep]);

    const openEditTask = useCallback((anchor: DOMRect, task: PatientTask, bedNumber: string) => {
        setEditTarget({ anchor, task, bedNumber });
    }, []);

    const openMoveBed = useCallback((anchor: DOMRect, patient: CensusPatient) => {
        setMoveTarget({ anchor, patient });
    }, []);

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
                {visibleEntries.map(({ patient, taskFilter }) => (
                    <PatientCard
                        key={patient.id}
                        patient={patient}
                        actions={cardActions}
                        matches={taskFilter}
                        marks={marks.get(patient.id)}
                        isConfigMode={isConfigMode}
                        onAddTask={workspace.openNewTask}
                        onEditTask={openEditTask}
                        onOpenMoveBed={openMoveBed}
                    />
                ))}

                {visibleEntries.length === 0 && !isConfigMode && (
                    <div className="col-span-full py-14 text-center text-muted">
                        <Icon name={patients.length === 0 ? 'bed' : filters.normalizedQuery ? 'search' : 'check'} size={38} />
                        <p className="mt-2 text-xl font-bold text-ink">{patients.length === 0 ? 'Sin camas' : 'Sin resultados'}</p>
                        <p className="mt-1">
                            {patients.length === 0
                                ? 'Añádelas desde «Más opciones», en «Editar camas».'
                                : 'No hay camas ni tareas con este filtro.'}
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

            {editTarget && (
                <EditTaskSheet
                    task={editTarget.task}
                    bedNumber={editTarget.bedNumber}
                    patients={patients}
                    anchor={editTarget.anchor}
                    onSave={actions.editTask}
                    onDelete={setDeleteTarget}
                    onClose={() => setEditTarget(null)}
                />
            )}
            {deleteTarget && (
                <ConfirmDialog
                    title="¿Borrar esta tarea?"
                    message={deleteTarget.description}
                    confirmLabel="Borrar"
                    onConfirm={() => void actions.removeTask(deleteTarget)}
                    onClose={() => setDeleteTarget(null)}
                />
            )}
            {moveTarget && (
                <MoveBedSheet
                    patient={moveTarget.patient}
                    patients={patients}
                    anchor={moveTarget.anchor}
                    onMove={actions.moveBed}
                    onClose={() => setMoveTarget(null)}
                />
            )}
        </WardDayGate>
    );
}

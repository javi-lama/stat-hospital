import { useState } from 'react';
import { cn } from '@/lib/cn';
import { formatDateForUI } from '@/lib/dateUtils';
import { percent, progressColor } from '@/lib/progressUtils';
import type { Workspace } from '@/layout/useWorkspace';
import { Button, IconButton } from '@/ui/Button';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { DropdownMenu, MenuItem } from '@/ui/DropdownMenu';
import { Icon } from '@/ui/Icon';
import { useIsPhone } from '@/ui/useMediaQuery';
import { MAX_BEDS } from './beds';
import { HandoffSheet } from './HandoffSheet';

interface CensusToolbarProps {
    workspace: Workspace;
    isConfigMode: boolean;
    onToggleConfigMode: () => void;
}

/** Title of the board, progress of the day and the actions on the whole ward. */
export function CensusToolbar({ workspace, isConfigMode, onToggleConfigMode }: CensusToolbarProps) {
    const { ward, census: { patients, actions }, selectedDate, isToday } = workspace;
    const isPhone = useIsPhone();
    const [isImporting, setIsImporting] = useState(false);
    const [isConfirmingClear, setIsConfirmingClear] = useState(false);
    const [handoffAnchor, setHandoffAnchor] = useState<DOMRect | null>(null);
    const tasks = patients.flatMap((patient) => patient.tasks);
    const total = tasks.length;
    const done = tasks.filter((task) => task.isCompleted).length;

    const importPending = async () => {
        setIsImporting(true);
        await actions.importPending(selectedDate);
        setIsImporting(false);
    };

    if (isConfigMode) {
        return (
            <div className="flex items-center justify-between gap-3 pt-3 pb-4 sm:pt-4.5">
                <div>
                    <h1 className="page-title">Editar camas</h1>
                    <p className="mt-1 text-muted tabular-nums">{patients.length} de {MAX_BEDS} camas</p>
                </div>
                <Button variant="filled" onClick={onToggleConfigMode}>Listo</Button>
            </div>
        );
    }

    return (
        // Phones: the progress takes a full row under the title and the buttons. Wider screens: it sits under the title.
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 pt-3 pb-3.5 sm:items-end sm:pt-4.5">
            <h1 className="page-title min-w-0">{isPhone ? ward.name : 'Tareas'}</h1>
            <div className="col-span-2 mt-2 flex items-center gap-2.5 text-muted tabular-nums sm:col-span-1 sm:col-start-1 sm:row-start-2 sm:mt-1.5">
                {total > 0 ? (
                    <>
                        <span aria-hidden="true" className="h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-fill-strong sm:max-w-40">
                            <span
                                // A short stub at zero, so the starting color is visible.
                                style={{
                                    transform: `scaleX(${Math.max(done / total, 0.04)})`,
                                    backgroundColor: progressColor(percent(done, total)),
                                }}
                                className="block h-full origin-left rounded-full transition duration-420 ease-out motion-reduce:transition-none"
                            />
                        </span>
                        <span className="shrink-0">
                            {done} de {total} {total === 1 ? 'tarea completa' : 'tareas completas'}
                        </span>
                    </>
                ) : 'Sin tareas este día'}
            </div>

            <div className="col-start-2 row-start-1 flex gap-2 sm:row-span-2">
                {isToday && !isPhone && (
                    <Button onClick={() => void importPending()} disabled={isImporting} aria-label="Traer pendientes de ayer">
                        <Icon name={isImporting ? 'sync' : 'redo'} size={20} className={cn(isImporting && 'animate-spin')} />
                        <span className="hidden md:inline">Traer de ayer</span>
                    </Button>
                )}
                <Button
                    icon="assignment"
                    aria-label="Entregar guardia"
                    onClick={(event) => setHandoffAnchor(event.currentTarget.getBoundingClientRect())}
                    className="max-sm:w-11 max-sm:px-0"
                >
                    <span className="hidden sm:inline">Entregar guardia</span>
                </Button>
                <DropdownMenu
                    label="Más opciones"
                    trigger={(props) => <IconButton {...props} icon="more_horiz" label="Más opciones" className="max-sm:size-11" />}
                >
                    {isToday && isPhone && (
                        <MenuItem icon="redo" isDisabled={isImporting} onSelect={() => void importPending()}>Traer pendientes de ayer</MenuItem>
                    )}
                    <MenuItem icon="tune" onSelect={onToggleConfigMode}>Editar camas</MenuItem>
                    <MenuItem icon="delete" isDestructive isDisabled={total === 0} onSelect={() => setIsConfirmingClear(true)}>
                        Borrar tareas del día
                    </MenuItem>
                </DropdownMenu>
            </div>

            {handoffAnchor && (
                <HandoffSheet
                    patients={patients}
                    wardId={ward.id}
                    wardName={ward.name}
                    selectedDate={selectedDate}
                    anchor={handoffAnchor}
                    onClose={() => setHandoffAnchor(null)}
                />
            )}
            {isConfirmingClear && (
                <ConfirmDialog
                    title="¿Borrar todas las tareas?"
                    message={`Se borrarán todas las tareas del servicio para ${formatDateForUI(selectedDate)}. Podrás deshacerlo durante unos segundos.`}
                    confirmLabel="Borrar todas"
                    onConfirm={() => void actions.clearTasks()}
                    onClose={() => setIsConfirmingClear(false)}
                />
            )}
        </div>
    );
}

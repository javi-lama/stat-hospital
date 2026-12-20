import { useState } from 'react';
import { cn } from '@/lib/cn';
import { formatDateForUI } from '@/lib/dateUtils';
import { calculateTaskProgress } from '@/lib/progressUtils';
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

const TITLE_CLASS = 'text-[28px] leading-tight font-bold tracking-[-0.022em] text-balance sm:text-[30px]';

/** Title of the board, progress of the day and the actions on the whole ward. */
export function CensusToolbar({ workspace, isConfigMode, onToggleConfigMode }: CensusToolbarProps) {
    const { ward, census: { patients, actions }, selectedDate, isToday } = workspace;
    const isPhone = useIsPhone();
    const [isImporting, setIsImporting] = useState(false);
    const [isConfirmingClear, setIsConfirmingClear] = useState(false);
    const [handoffAnchor, setHandoffAnchor] = useState<DOMRect | null>(null);
    const { completedSteps, totalSteps } = calculateTaskProgress(patients.flatMap((patient) => patient.tasks));

    const importPending = async () => {
        setIsImporting(true);
        await actions.importPending(selectedDate);
        setIsImporting(false);
    };

    if (isConfigMode) {
        return (
            <div className="flex items-center justify-between gap-3 pt-3 pb-4 sm:pt-4.5">
                <div>
                    <h1 className={TITLE_CLASS}>Editar camas</h1>
                    <p className="mt-1 text-muted tabular-nums">{patients.length} de {MAX_BEDS} camas</p>
                </div>
                <Button variant="filled" onClick={onToggleConfigMode}>Listo</Button>
            </div>
        );
    }

    return (
        <div className="flex items-center justify-between gap-3 pt-3 pb-3.5 sm:items-end sm:pt-4.5">
            <div className="min-w-0">
                <h1 className={TITLE_CLASS}>{isPhone ? ward.name : 'Tareas'}</h1>
                <div className="mt-1.5 flex items-center gap-2.5 text-muted tabular-nums">
                    {totalSteps > 0 ? (
                        <>
                            <span aria-hidden="true" className="h-[5px] w-18 overflow-hidden rounded-full bg-fill-strong sm:w-30">
                                <span
                                    style={{ transform: `scaleX(${completedSteps / totalSteps})` }}
                                    className={cn(
                                        'block h-full origin-left rounded-full transition duration-420 ease-out motion-reduce:transition-none',
                                        completedSteps === totalSteps ? 'bg-success' : 'bg-primary',
                                    )}
                                />
                            </span>
                            {completedSteps} de {totalSteps} pasos
                        </>
                    ) : 'Sin tareas este día'}
                </div>
            </div>

            <div className="flex shrink-0 gap-2">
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
                    <MenuItem icon="delete" isDestructive isDisabled={totalSteps === 0} onSelect={() => setIsConfirmingClear(true)}>
                        Borrar tareas del día
                    </MenuItem>
                </DropdownMenu>
            </div>

            {handoffAnchor && (
                <HandoffSheet patients={patients} anchor={handoffAnchor} onClose={() => setHandoffAnchor(null)} />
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

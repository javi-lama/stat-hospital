import { memo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import { calculateTaskProgress } from '@/lib/progressUtils';
import type { CensusPatient, PatientTask } from '@/types/domain';
import { IconButton } from '@/ui/Button';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { DropdownMenu, MenuItem } from '@/ui/DropdownMenu';
import { Icon } from '@/ui/Icon';
import { InlineEditableText } from '@/ui/InlineEditableText';
import { ProgressRing } from '@/ui/ProgressRing';
import { TaskRow } from './TaskRow';
import type { CensusActions } from './useCensus';
import type { TaskFilter } from './useCensusFilters';
import type { TaskMark } from './useTaskMarks';

interface PatientCardProps {
    patient: CensusPatient;
    actions: CensusActions;
    /** Active filter, or null to show every task. */
    matches: TaskFilter | null;
    /** Tasks of this bed that have just changed. */
    marks?: ReadonlyMap<string, TaskMark>;
    /** Editing beds instead of tasks. */
    isConfigMode: boolean;
    onAddTask: (anchor: DOMRect, patientId: string) => void;
    onEditTask?: (anchor: DOMRect, task: PatientTask, bedNumber: string) => void;
    onOpenMoveBed?: (anchor: DOMRect, patient: CensusPatient) => void;
}

/** One bed. Memoized: checking a task must not render the other cards. */
export const PatientCard = memo(function PatientCard({
    patient, actions, matches, marks, isConfigMode, onAddTask, onEditTask, onOpenMoveBed,
}: PatientCardProps) {
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
    const [isConfirmingDischarge, setIsConfirmingDischarge] = useState(false);
    const bedAnchorRef = useRef<HTMLDivElement>(null);
    const { id, bedNumber, diagnosis, status, tasks } = patient;
    const isDischargeReady = status === 'discharge_ready';
    const isBedEmpty = !diagnosis && tasks.length === 0 && status === 'stable';

    const visibleTasks = matches ? tasks.filter(matches) : tasks;
    const { percentage, completedSteps, totalSteps } = calculateTaskProgress(tasks); // of the whole bed, filtered or not

    return (
        <article aria-label={`Cama ${bedNumber}`} className="rounded-[20px] bg-card px-4 pt-3.5 pb-1.5 shadow-card">
            <header className="flex items-center gap-3 pb-2.5">
                <div className={cn('min-w-0 flex-1', isConfigMode ? 'space-y-2 pt-1' : 'space-y-0.5')}>
                    <h3>
                        {isConfigMode ? (
                            <InlineEditableText
                                value={bedNumber}
                                label="Número de cama"
                                onSave={(value) => void actions.patchBed(patient, 'bedNumber', value)}
                                isRequired
                                isAlwaysEditing
                                maxLength={20}
                                className="text-[23px] leading-tight font-bold tracking-[-0.02em] tabular-nums"
                            />
                        ) : (
                            <div ref={bedAnchorRef}>
                                <DropdownMenu
                                    label={`Cama ${bedNumber}`}
                                    trigger={(props) => (
                                        <button
                                            {...props}
                                            type="button"
                                            aria-label={`Cama ${bedNumber}${isDischargeReady ? ', posible alta' : ''}. Opciones de cama`}
                                            className="press -mx-1.5 flex w-[calc(100%+0.75rem)] items-center justify-between gap-2 rounded-xl px-1.5 py-0.5 text-left hover:bg-fill"
                                        >
                                            <span className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-1">
                                                <span className="text-[23px] leading-tight font-bold tracking-[-0.02em] tabular-nums wrap-anywhere">
                                                    {bedNumber}
                                                </span>
                                                {isDischargeReady && (
                                                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-discharge-soft px-2.5 py-0.5 text-xs font-semibold text-discharge">
                                                        Posible alta
                                                    </span>
                                                )}
                                            </span>
                                            <Icon name="expand_more" size={20} className="shrink-0 text-muted" />
                                        </button>
                                    )}
                                >
                                    <MenuItem icon="door_open" onSelect={() => void actions.toggleDischargeReady(patient)}>
                                        {isDischargeReady ? 'Quitar posible alta' : 'Marcar posible alta'}
                                    </MenuItem>
                                    <MenuItem
                                        icon="swap_horiz"
                                        onSelect={() => {
                                            const rect = bedAnchorRef.current?.getBoundingClientRect();
                                            if (rect) onOpenMoveBed?.(rect, patient);
                                        }}
                                    >
                                        Trasladar de cama…
                                    </MenuItem>
                                    <MenuItem
                                        icon="redo"
                                        isDestructive
                                        isDisabled={isBedEmpty}
                                        onSelect={() => setIsConfirmingDischarge(true)}
                                    >
                                        Vaciar cama (alta)…
                                    </MenuItem>
                                </DropdownMenu>
                            </div>
                        )}
                    </h3>
                    <InlineEditableText
                        value={diagnosis}
                        label="Diagnóstico"
                        onSave={(value) => void actions.patchBed(patient, 'diagnosis', value)}
                        isAlwaysEditing={isConfigMode}
                        maxLength={500}
                        placeholder="Sin diagnóstico"
                        className={isConfigMode ? undefined : 'text-muted'}
                    />
                </div>
                {isConfigMode ? (
                    <IconButton
                        icon="remove"
                        label={`Borrar cama ${bedNumber}`}
                        onClick={() => setIsConfirmingDelete(true)}
                        className="bg-danger text-on-danger hover:bg-danger hover:brightness-110"
                    />
                ) : (
                    <>
                        {totalSteps > 0 && (
                            <ProgressRing percentage={percentage} label={`${completedSteps} de ${totalSteps} pasos`}>
                                {totalSteps - completedSteps}
                            </ProgressRing>
                        )}
                        <IconButton
                            icon="add"
                            label={`Añadir tarea a la cama ${bedNumber}`}
                            onClick={(event) => onAddTask(event.currentTarget.getBoundingClientRect(), id)}
                            className="bg-primary-soft text-primary"
                        />
                    </>
                )}
            </header>

            {!isConfigMode && (tasks.length === 0 ? (
                <p className="border-t border-separator py-3 text-muted">Sin tareas para este día</p>
            ) : (
                <ul>
                    {visibleTasks.map((task) => (
                        <TaskRow
                            key={task.id}
                            task={task}
                            bedNumber={bedNumber}
                            actions={actions}
                            mark={marks?.get(task.id)}
                            onEdit={onEditTask}
                        />
                    ))}
                </ul>
            ))}

            {isConfirmingDelete && (
                <ConfirmDialog
                    title={`¿Borrar la cama ${bedNumber}?`}
                    message="La cama y sus tareas dejarán de verse en todos los dispositivos. Podrás deshacerlo durante unos segundos."
                    confirmLabel="Borrar cama"
                    onConfirm={() => void actions.removeBed(patient)}
                    onClose={() => setIsConfirmingDelete(false)}
                />
            )}
            {isConfirmingDischarge && (
                <ConfirmDialog
                    title={`¿Dar de alta en la cama ${bedNumber}?`}
                    message="Se archivará este paciente con sus tareas y la cama quedará libre para un nuevo ingreso. Podrás deshacerlo durante unos segundos."
                    confirmLabel="Vaciar cama"
                    onConfirm={() => void actions.dischargeBed(patient)}
                    onClose={() => setIsConfirmingDischarge(false)}
                />
            )}
        </article>
    );
});

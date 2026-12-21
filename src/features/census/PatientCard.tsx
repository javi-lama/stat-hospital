import { memo, useState } from 'react';
import { cn } from '@/lib/cn';
import { calculateTaskProgress } from '@/lib/progressUtils';
import type { CensusPatient } from '@/types/domain';
import { IconButton } from '@/ui/Button';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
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
}

/** One bed. Memoized: checking a task must not render the other cards. */
export const PatientCard = memo(function PatientCard({
    patient, actions, matches, marks, isConfigMode, onAddTask,
}: PatientCardProps) {
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
    const { id, bedNumber, diagnosis, tasks } = patient;

    const visibleTasks = matches ? tasks.filter(matches) : tasks;
    const { percentage, completedSteps, totalSteps } = calculateTaskProgress(tasks); // of the whole bed, filtered or not

    return (
        <article aria-label={`Cama ${bedNumber}`} className="rounded-[20px] bg-card px-4 pt-3.5 pb-1.5 shadow-card">
            <header className="flex items-center gap-3 pb-2.5">
                <div className={cn('min-w-0 flex-1', isConfigMode ? 'space-y-2 pt-1' : 'space-y-0.5')}>
                    <h3>
                        <InlineEditableText
                            value={bedNumber}
                            label="Número de cama"
                            onSave={(value) => void actions.patchBed(patient, 'bedNumber', value)}
                            isRequired
                            isAlwaysEditing={isConfigMode}
                            maxLength={20}
                            className="max-w-32 text-[23px] leading-tight font-bold tracking-[-0.02em] tabular-nums"
                        />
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
                        <TaskRow key={task.id} task={task} bedNumber={bedNumber} actions={actions} mark={marks?.get(task.id)} />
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
        </article>
    );
});

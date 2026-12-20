import { memo, useRef, useState, type CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { TASK_META, taskStatusText } from '@/lib/taskMeta';
import type { PatientTask } from '@/types/domain';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Icon } from '@/ui/Icon';
import { SwipeRow } from '@/ui/SwipeRow';
import { EditTaskSheet } from './EditTaskSheet';
import { StepControl } from './StepControl';
import type { CensusActions } from './useCensus';

interface TaskRowProps {
    task: PatientTask;
    bedNumber: string;
    actions: CensusActions;
}

const SWIPE_ACTION_CLASS = 'flex flex-col items-center justify-center gap-0.5 text-[13px] font-semibold';

/** One task. Tap the text to edit or delete it, or swipe the row on a phone. */
export const TaskRow = memo(function TaskRow({ task, bedNumber, actions }: TaskRowProps) {
    const textRef = useRef<HTMLButtonElement>(null);
    const [editAnchor, setEditAnchor] = useState<DOMRect | null>(null);
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
    const { icon, tone } = TASK_META[task.type];

    const startEditing = () => setEditAnchor(textRef.current?.getBoundingClientRect() ?? null);

    return (
        <li style={{ '--tone': tone } as CSSProperties} className="border-t border-separator">
            <SwipeRow
                actions={(
                    <>
                        <button type="button" onClick={startEditing} className={cn(SWIPE_ACTION_CLASS, 'bg-muted text-card')}>
                            <Icon name="edit" size={22} />
                            Editar
                        </button>
                        <button type="button" onClick={() => setIsConfirmingDelete(true)} className={cn(SWIPE_ACTION_CLASS, 'bg-danger text-on-danger')}>
                            <Icon name="delete" size={22} />
                            Borrar
                        </button>
                    </>
                )}
            >
                <div className="flex min-h-14 items-center gap-2.5 py-1.5">
                    <span className="grid size-7.5 shrink-0 place-items-center rounded-[9px] bg-(--tone)/13 text-(--tone)">
                        <Icon name={icon} size={19} />
                    </span>
                    <button
                        ref={textRef}
                        type="button"
                        onClick={startEditing}
                        className="min-w-0 flex-1 rounded-lg py-1.5 text-left leading-tight"
                    >
                        <span className={cn('block font-medium wrap-anywhere transition-colors duration-200', task.isCompleted && 'font-normal text-muted')}>
                            {task.description}
                        </span>
                        <span className={cn('text-[13px]', task.isCompleted ? 'text-success' : 'text-muted')}>
                            {taskStatusText(task.steps)}
                        </span>
                        <span className="sr-only">. Editar</span>
                    </button>
                    <StepControl
                        steps={task.steps}
                        description={task.description}
                        onToggle={(index) => void actions.toggleStep(task, index)}
                    />
                </div>
            </SwipeRow>

            {editAnchor && (
                <EditTaskSheet
                    task={task}
                    bedNumber={bedNumber}
                    anchor={editAnchor}
                    onSave={(description) => void actions.editTask(task, description)}
                    onDelete={() => setIsConfirmingDelete(true)}
                    onClose={() => setEditAnchor(null)}
                />
            )}
            {isConfirmingDelete && (
                <ConfirmDialog
                    title="¿Borrar esta tarea?"
                    message={task.description}
                    confirmLabel="Borrar"
                    onConfirm={() => void actions.removeTask(task)}
                    onClose={() => setIsConfirmingDelete(false)}
                />
            )}
        </li>
    );
});

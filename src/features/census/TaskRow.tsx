import { memo, useState } from 'react';
import { cn } from '@/lib/cn';
import { TASK_META } from '@/lib/taskMeta';
import type { PatientTask } from '@/types/domain';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Icon } from '@/ui/Icon';
import { InlineInput } from '@/ui/InlineInput';
import type { CensusActions } from './useCensus';

interface TaskRowProps {
    task: PatientTask;
    actions: CensusActions;
    isConfigMode: boolean;
}

const ACTION_CLASS = 'text-[10px] rounded px-1.5 py-0.5 font-bold uppercase tracking-wide transition-colors';

export const TaskRow = memo(function TaskRow({ task, actions, isConfigMode }: TaskRowProps) {
    const [isEditing, setIsEditing] = useState(false);
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);

    return (
        // On narrow cards the text takes the first line and the controls go below it.
        <li className="flex flex-wrap @md:flex-nowrap items-center group/task py-2 gap-3">
            <div className="flex items-center gap-2 basis-full @md:basis-0 grow min-w-0 @md:pr-4">
                <Icon name={TASK_META[task.type].icon} className="shrink-0 mt-0.5 text-primary" />
                {isEditing ? (
                    <InlineInput
                        value={task.description}
                        label="Descripción de la tarea"
                        onSave={(description) => void actions.editTask(task, description)}
                        onClose={() => setIsEditing(false)}
                        isRequired
                        autoFocus
                        className="w-full text-sm font-medium bg-transparent border-b border-primary focus:outline-none"
                    />
                ) : (
                    <span className={cn('min-w-0 text-sm font-medium break-words leading-tight', task.isCompleted && 'text-gray-400 line-through')}>
                        {task.description}
                    </span>
                )}
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-8 @md:ml-0">
                {task.steps.map((step, index) => (
                    <button
                        key={index}
                        type="button"
                        role="checkbox"
                        aria-checked={step.value}
                        aria-label={`${step.label}: ${task.description}`}
                        title={step.label}
                        disabled={isConfigMode}
                        onClick={() => void actions.toggleStep(task, index)}
                        className={cn(
                            // The invisible border makes a small box easy to tap.
                            'relative after:absolute after:-inset-x-1.5 after:-inset-y-3.5',
                            'size-4 rounded border-2 flex items-center justify-center transition-all hover:scale-110 active:scale-95 disabled:opacity-50 disabled:grayscale',
                            step.value ? 'border-primary bg-primary' : 'border-gray-300 hover:border-primary bg-white',
                        )}
                    >
                        {step.value && <Icon name="check" size={12} className="text-white" />}
                    </button>
                ))}
            </div>

            <div className="flex items-center gap-1 shrink-0 ml-auto lg:opacity-0 lg:group-hover/task:opacity-100 lg:focus-within:opacity-100 transition-opacity duration-200 pl-3">
                <button
                    type="button"
                    onClick={() => setIsEditing(true)}
                    className={cn(ACTION_CLASS, 'text-secondary hover:text-primary hover:bg-gray-100')}
                >
                    Editar
                </button>
                <button
                    type="button"
                    onClick={() => setIsConfirmingDelete(true)}
                    className={cn(ACTION_CLASS, 'text-red-400 hover:text-red-500 hover:bg-red-50')}
                >
                    Borrar
                </button>
            </div>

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

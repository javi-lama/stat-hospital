import { memo, useState } from 'react';
import { cn } from '@/lib/cn';
import { calculateTaskProgress } from '@/lib/progressUtils';
import type { CensusPatient } from '@/types/domain';
import { ConfirmDialog } from '@/ui/ConfirmDialog';
import { Icon } from '@/ui/Icon';
import { InlineEditableText } from '@/ui/InlineEditableText';
import { TaskRow } from './TaskRow';
import type { CensusActions } from './useCensus';
import type { TaskFilter } from './useCensusFilters';

interface PatientCardProps {
    patient: CensusPatient;
    actions: CensusActions;
    /** Active filter, or null to show every task. */
    matches: TaskFilter | null;
    /** Editing beds instead of tasks. */
    isConfigMode: boolean;
}

/** One bed. Memoized: checking a task must not render the other cards. */
export const PatientCard = memo(function PatientCard({ patient, actions, matches, isConfigMode }: PatientCardProps) {
    const [isConfirmingDelete, setIsConfirmingDelete] = useState(false);
    const { bedNumber, diagnosis, status, tasks } = patient;

    const visibleTasks = matches ? tasks.filter(matches) : tasks;
    const progress = calculateTaskProgress(tasks); // of the whole bed, filtered or not
    const isReady = status === 'discharge_ready' || (tasks.length > 0 && tasks.every((task) => task.isCompleted));

    return (
        <article
            aria-label={`Cama ${bedNumber}`}
            className={cn(
                'rounded-xl shadow-sm border p-5 group transition-all duration-200 relative',
                isReady ? 'bg-success-bg border-success/30' : 'bg-white border-border-light hover:border-primary/50',
                isConfigMode && 'animate-shake ring-2 ring-primary/20',
                matches && (visibleTasks.length > 0
                    ? 'ring-2 ring-primary shadow-primary/10 scale-[1.01]'
                    : 'opacity-25 grayscale-[0.5] scale-95'),
            )}
        >
            {isConfigMode && (
                <button
                    type="button"
                    onClick={() => setIsConfirmingDelete(true)}
                    aria-label={`Borrar cama ${bedNumber}`}
                    className="absolute -top-3 -right-3 size-8 bg-red-500 text-white rounded-full flex items-center justify-center shadow-md hover:scale-110 transition-transform z-20"
                >
                    <Icon name="close" />
                </button>
            )}

            <div className="flex justify-between items-center mb-3">
                <h3 className="text-xl font-bold">
                    <InlineEditableText
                        value={bedNumber}
                        label="Número de cama"
                        onSave={(value) => void actions.patchBed(patient, 'bedNumber', value)}
                        isRequired
                        isAlwaysEditing={isConfigMode}
                        textClassName={cn('transition-colors', isReady ? 'text-success' : 'group-hover:text-primary')}
                        inputClassName="text-xl w-24"
                    />
                </h3>
                <div className="flex items-center gap-3">
                    <div className="w-24 h-2 bg-gray-200 rounded-full overflow-hidden">
                        <div
                            className={cn('h-full transition-all duration-500', progress.bgClass)}
                            style={{ width: `${progress.percentage}%` }}
                        />
                    </div>
                    <span className={cn('text-xs font-bold', progress.textClass)}>{progress.percentage}%</span>
                </div>
            </div>

            <div className="flex items-center gap-3 mb-4">
                <div className="size-10 shrink-0 rounded-full bg-gray-100 flex items-center justify-center text-gray-500">
                    <Icon name="person" />
                </div>
                <div className="flex-1 min-w-0">
                    <InlineEditableText
                        value={diagnosis}
                        label="Diagnóstico"
                        onSave={(value) => void actions.patchBed(patient, 'diagnosis', value)}
                        isAlwaysEditing={isConfigMode}
                        placeholder="Sin diagnóstico"
                        textClassName="text-sm font-bold leading-tight"
                        inputClassName="text-sm w-full"
                    />
                </div>
            </div>

            <div className="h-px bg-border-light w-full mb-4" />

            {tasks.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-4 text-gray-400">
                    <Icon name="task" className="mb-1 opacity-50" />
                    <span className="text-xs">Sin tareas activas</span>
                </div>
            ) : (
                <ul className="@container space-y-3">
                    {visibleTasks.map((task) => (
                        <TaskRow key={task.id} task={task} actions={actions} isConfigMode={isConfigMode} />
                    ))}
                </ul>
            )}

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

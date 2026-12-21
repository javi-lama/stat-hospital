import { useId, useState, type CSSProperties, type FormEvent } from 'react';
import { addDays, formatDateForDB, parseLocalDate } from '@/lib/dateUtils';
import { buildInitialSteps, TASK_META } from '@/lib/taskMeta';
import type { TaskEdit } from '@/services/tasks';
import { TASK_TYPES, type CensusPatient, type PatientTask, type TaskType, type Workflow } from '@/types/domain';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { Sheet } from '@/ui/Sheet';
import { useCloseSheet } from '@/ui/useCloseSheet';

const CLINICAL_CATEGORIES = TASK_TYPES.filter((type) => type !== 'admin');
const WORKFLOWS = [{ value: 'clinical', label: '3 pasos' }, { value: 'admin', label: '1 paso' }] as const;
const LABEL_CLASS = 'mb-1.5 block font-semibold text-muted';
const FIELD_CLASS = 'block w-full rounded-[13px] bg-fill px-3.5 py-3 text-base';

export interface EditTaskFormProps {
    task: PatientTask;
    patients: CensusPatient[];
    onSave: (task: PatientTask, edit: TaskEdit) => Promise<boolean>;
    onDelete: (task: PatientTask) => void;
}

export function EditTaskForm({ task, patients, onSave, onDelete }: EditTaskFormProps) {
    const id = useId();
    const close = useCloseSheet();
    const initialWorkflow: Workflow = task.steps.length > 1 ? 'clinical' : 'admin';

    const [text, setText] = useState(task.description);
    const [type, setType] = useState<TaskType>(task.type);
    const [workflow, setWorkflow] = useState<Workflow>(initialWorkflow);
    const [patientId, setPatientId] = useState(task.patientId);
    const [dueDate, setDueDate] = useState(task.dueDate);
    const [isSaving, setIsSaving] = useState(false);
    const [saveError, setSaveError] = useState<string | null>(null);

    const categories = task.type === 'admin' ? TASK_TYPES : CLINICAL_CATEGORIES;
    const today = formatDateForDB(new Date());
    const minDate = formatDateForDB(addDays(new Date(), -364));
    const maxDate = formatDateForDB(addDays(new Date(), 364));
    const description = text.trim();

    const postponeOneDay = () => {
        const next = formatDateForDB(addDays(parseLocalDate(dueDate), 1));
        setDueDate(next > maxDate ? maxDate : next);
        setSaveError(null);
    };

    const submit = async (event?: FormEvent) => {
        event?.preventDefault();
        if (isSaving) return;
        setSaveError(null);

        if (description.length < 3) {
            setSaveError('Escribe al menos 3 letras');
            return;
        }
        if (description.length > 500) {
            setSaveError('Máximo 500 caracteres');
            return;
        }
        if (!patients.some((patient) => patient.id === patientId)) {
            setSaveError('Esa cama ya no está en este servicio.');
            return;
        }
        if (!dueDate || dueDate < minDate || dueDate > maxDate) {
            setSaveError('La fecha debe estar dentro de un año.');
            return;
        }

        const hasChanges = description !== task.description
            || type !== task.type
            || workflow !== initialWorkflow
            || patientId !== task.patientId
            || dueDate !== task.dueDate;

        if (!hasChanges) {
            close();
            return;
        }

        const steps = workflow === initialWorkflow
            ? task.steps
            : buildInitialSteps(workflow).map((step) => ({ ...step, value: task.isCompleted }));

        setIsSaving(true);
        const ok = await onSave(task, { patientId, description, type, steps, dueDate });
        setIsSaving(false);
        if (!ok) {
            setSaveError('No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.');
            return;
        }
        close();
    };

    return (
        <form onSubmit={(event) => void submit(event)} className="space-y-4">
            <div>
                <label htmlFor={`${id}-description`} className={LABEL_CLASS}>Descripción</label>
                <textarea
                    id={`${id}-description`}
                    data-autofocus
                    rows={2}
                    maxLength={500}
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
                        event.preventDefault();
                        void submit();
                    }}
                    className={`${FIELD_CLASS} resize-none`}
                />
            </div>

            <fieldset>
                <legend className={LABEL_CLASS}>Categoría</legend>
                <div className="grid grid-cols-3 gap-2">
                    {categories.map((item) => (
                        <label
                            key={item}
                            style={{ '--tone': TASK_META[item].tone } as CSSProperties}
                            className="press flex min-h-14 cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[13px] bg-fill px-1 text-[12px] font-semibold hover:bg-fill-strong has-checked:bg-(--tone) has-checked:text-card has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
                        >
                            <input
                                type="radio"
                                name={`${id}-type`}
                                value={item}
                                checked={type === item}
                                onChange={() => setType(item)}
                                className="peer sr-only"
                            />
                            <Icon name={TASK_META[item].icon} size={20} className="text-(--tone) peer-checked:text-card" />
                            {TASK_META[item].label}
                        </label>
                    ))}
                </div>
            </fieldset>

            <div>
                <p className={LABEL_CLASS}>Seguimiento</p>
                <SegmentedControl
                    label="Seguimiento"
                    options={WORKFLOWS}
                    value={workflow}
                    onChange={setWorkflow}
                />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
                <div>
                    <label htmlFor={`${id}-bed`} className={LABEL_CLASS}>Cama</label>
                    <div className="relative">
                        <select
                            id={`${id}-bed`}
                            value={patientId}
                            onChange={(event) => setPatientId(event.target.value)}
                            className={`${FIELD_CLASS} cursor-pointer appearance-none truncate pr-9`}
                        >
                            {patients.map((patient) => (
                                <option key={patient.id} value={patient.id}>
                                    Cama {patient.bedNumber}
                                </option>
                            ))}
                        </select>
                        <Icon name="expand_more" size={20} className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-muted" />
                    </div>
                </div>

                <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label htmlFor={`${id}-date`} className="font-semibold text-muted">Fecha</label>
                        <button
                            type="button"
                            onClick={postponeOneDay}
                            disabled={dueDate >= maxDate}
                            className="press rounded-full bg-primary-soft px-2.5 py-0.5 text-xs font-semibold text-primary disabled:opacity-45"
                        >
                            {dueDate === today ? 'Pasar a mañana' : '+1 día'}
                        </button>
                    </div>
                    <input
                        id={`${id}-date`}
                        type="date"
                        value={dueDate}
                        min={minDate}
                        max={maxDate}
                        onChange={(event) => setDueDate(event.target.value)}
                        className={FIELD_CLASS}
                    />
                </div>
            </div>

            {saveError && (
                <p role="alert" className="rounded-[13px] bg-danger-soft px-3.5 py-3 font-medium text-danger">{saveError}</p>
            )}

            <div className="grid grid-cols-2 gap-2.5 pt-1">
                <Button
                    size="lg"
                    variant="dangerSoft"
                    disabled={isSaving}
                    onClick={() => {
                        close();
                        onDelete(task);
                    }}
                >
                    Borrar
                </Button>
                <Button size="lg" variant="filled" type="submit" disabled={isSaving || !description}>
                    {isSaving ? 'Guardando…' : 'Guardar'}
                </Button>
            </div>
        </form>
    );
}

interface EditTaskSheetProps extends EditTaskFormProps {
    bedNumber: string;
    anchor: DOMRect;
    onClose: () => void;
}

export function EditTaskSheet({ bedNumber, anchor, onClose, ...form }: EditTaskSheetProps) {
    return (
        <Sheet title="Editar tarea" subtitle={`Cama ${bedNumber}`} anchor={anchor} onClose={onClose}>
            <EditTaskForm {...form} />
        </Sheet>
    );
}

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { z } from 'zod';
import { formatDateForDB, formatDateForUI, formatDayMonth } from '@/lib/dateUtils';
import { parseTaskLines, TASK_META } from '@/lib/taskMeta';
import type { NewTask } from '@/services/tasks';
import { TASK_TYPES, type CensusPatient } from '@/types/domain';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { SegmentedControl } from '@/ui/SegmentedControl';

const MAX_BATCH_TASKS = 10;
const MAX_DESCRIPTION_CHARS = 500;

const newTaskSchema = z.object({
    patientId: z.string().min(1, 'Elige una cama'),
    type: z.enum(TASK_TYPES),
    workflow: z.enum(['clinical', 'admin']),
    description: z.string().superRefine((raw, ctx) => {
        const lines = parseTaskLines(raw);
        if (lines.length === 0) {
            ctx.addIssue({ code: 'custom', message: 'Escribe al menos 3 letras' });
            return;
        }
        if (lines.length > MAX_BATCH_TASKS) {
            ctx.addIssue({ code: 'custom', message: `Máximo ${MAX_BATCH_TASKS} tareas a la vez` });
            return;
        }
        if (lines.some((line) => line.length < 3)) {
            ctx.addIssue({
                code: 'custom',
                message: lines.length === 1 ? 'Escribe al menos 3 letras' : 'Cada línea debe tener al menos 3 letras',
            });
            return;
        }
        if (lines.some((line) => line.length > MAX_DESCRIPTION_CHARS)) {
            ctx.addIssue({ code: 'custom', message: `Máximo ${MAX_DESCRIPTION_CHARS} caracteres por tarea` });
        }
    }),
});
type FormValues = z.infer<typeof newTaskSchema>;

/** "admin" is kept for old tasks; new ones use a specific category. */
const CATEGORIES = TASK_TYPES.filter((type) => type !== 'admin');
const WORKFLOWS = [{ value: 'clinical', label: '3 pasos' }, { value: 'admin', label: '1 paso' }] as const;
const WORKFLOW_HINT = { clinical: 'Ordenado, hecho y revisado', admin: 'Solo hecho' };

const LABEL_CLASS = 'mb-1.5 block font-semibold text-muted';
const FIELD_CLASS = 'block w-full rounded-[13px] bg-fill px-3.5 py-3 text-base aria-invalid:outline-2 aria-invalid:outline-danger';

export interface NewTaskFormProps {
    patients: CensusPatient[];
    /** Bed it was opened from. Without it, the form asks for one. */
    patientId?: string;
    selectedDate: Date;
    isToday: boolean;
    /** Resolves to false when the task could not be saved. */
    onCreate: (task: NewTask) => Promise<boolean>;
    /** Resolves to false when a multi-line batch could not be saved. */
    onCreateBatch?: (tasks: NewTask[]) => Promise<boolean>;
    onCreated?: () => void;
    /** Moves the workspace back to today after choosing "Crear para hoy". */
    onCorrectedToToday?: () => void;
}

export function NewTaskForm({
    patients, patientId: initialPatientId = '', selectedDate, isToday, onCreate, onCreateBatch, onCreated, onCorrectedToToday,
}: NewTaskFormProps) {
    const id = useId();
    const [isSaving, setIsSaving] = useState(false);
    // Shown here: toasts stay behind an open dialog.
    const [saveError, setSaveError] = useState<string | null>(null);
    const footerRef = useRef<HTMLDivElement>(null);
    const { register, handleSubmit, setValue, control, formState: { errors } } = useForm<FormValues>({
        resolver: zodResolver(newTaskSchema),
        defaultValues: { patientId: initialPatientId, type: 'lab', workflow: 'clinical', description: '' },
    });
    // Controlled: the list is empty while a day loads, and the browser would forget the choice.
    const [patientId, workflow, rawDescription] = useWatch({ control, name: ['patientId', 'workflow', 'description'] });
    const lines = parseTaskLines(rawDescription ?? '');
    const batchCount = lines.length;

    useEffect(() => {
        // The message makes the form taller: keep it and the button in view.
        if (saveError) footerRef.current?.scrollIntoView({ block: 'nearest' });
    }, [saveError]);

    const create = async (values: FormValues, date: Date, isCorrectedToToday = false) => {
        if (isSaving) return;
        setSaveError(null);
        if (!patients.some((patient) => patient.id === values.patientId)) {
            setSaveError('Esa cama ya no está en este servicio.');
            return;
        }
        const dueDate = formatDateForDB(date);
        const descriptions = parseTaskLines(values.description);
        setIsSaving(true);
        let isCreated: boolean;
        if (descriptions.length > 1) {
            const batch: NewTask[] = descriptions.map((description) => ({
                patientId: values.patientId,
                type: values.type,
                workflow: values.workflow,
                description,
                dueDate,
            }));
            if (onCreateBatch) {
                isCreated = await onCreateBatch(batch);
            } else {
                isCreated = true;
                for (const item of batch) {
                    if (!(await onCreate(item))) {
                        isCreated = false;
                        break;
                    }
                }
            }
        } else {
            isCreated = await onCreate({
                patientId: values.patientId,
                type: values.type,
                workflow: values.workflow,
                description: descriptions[0] ?? values.description.trim(),
                dueDate,
            });
        }
        setIsSaving(false);
        if (!isCreated) {
            setSaveError('No se pudo guardar. Revisa tu conexión e inténtalo de nuevo.');
            return; // keeps what was typed
        }
        if (isCorrectedToToday) onCorrectedToToday?.();
        onCreated?.();
    };

    const saveOnSelectedDate = handleSubmit((values) => create(values, selectedDate));
    const saveToday = handleSubmit((values) => create(values, new Date(), true));

    return (
        <form
            // On another day the user has to choose one: Enter alone never saves there.
            onSubmit={(event) => {
                event.preventDefault();
                if (isToday) void saveOnSelectedDate();
            }}
            className="space-y-5"
        >
            {!initialPatientId && (
                <div>
                    <label htmlFor={`${id}-patient`} className={LABEL_CLASS}>Cama</label>
                    <div className="relative">
                        <select
                            id={`${id}-patient`}
                            {...register('patientId')}
                            value={patientId}
                            aria-invalid={Boolean(errors.patientId)}
                            className={`${FIELD_CLASS} cursor-pointer appearance-none truncate pr-10`}
                        >
                            <option value="">Elegir cama</option>
                            {patients.map(({ id: bedId, bedNumber, diagnosis }) => (
                                <option key={bedId} value={bedId}>
                                    Cama {bedNumber} – {diagnosis || 'Sin diagnóstico'}
                                </option>
                            ))}
                        </select>
                        <Icon name="expand_more" size={22} className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-muted" />
                    </div>
                    {errors.patientId && <p role="alert" className="mt-1.5 text-danger">{errors.patientId.message}</p>}
                </div>
            )}

            <div>
                <label htmlFor={`${id}-description`} className={LABEL_CLASS}>Qué hay que hacer</label>
                <textarea
                    id={`${id}-description`}
                    data-autofocus
                    rows={2}
                    maxLength={MAX_DESCRIPTION_CHARS * MAX_BATCH_TASKS + 200}
                    placeholder="IC a Cardiología por riesgo quirúrgico (o varias líneas)"
                    {...register('description')}
                    aria-invalid={Boolean(errors.description)}
                    className={`${FIELD_CLASS} resize-none placeholder:text-muted`}
                />
                {batchCount > 1 && !errors.description && (
                    <p className="mt-1.5 text-sm font-medium text-primary">
                        Se crearán {batchCount} tareas (una por línea)
                    </p>
                )}
                {errors.description && <p role="alert" className="mt-1.5 text-danger">{errors.description.message}</p>}
            </div>

            <fieldset>
                <legend className={LABEL_CLASS}>Categoría</legend>
                <div className="grid grid-cols-3 gap-2">
                    {CATEGORIES.map((type) => (
                        <label
                            key={type}
                            style={{ '--tone': TASK_META[type].tone } as CSSProperties}
                            className="press flex min-h-17 cursor-pointer flex-col items-center justify-center gap-1 rounded-[14px] bg-fill px-1 text-[13px] font-semibold hover:bg-fill-strong has-checked:bg-(--tone) has-checked:text-card has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-primary"
                        >
                            <input type="radio" value={type} {...register('type')} className="peer sr-only" />
                            <Icon name={TASK_META[type].icon} size={23} className="text-(--tone) peer-checked:text-card" />
                            {TASK_META[type].label}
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
                    onChange={(value) => setValue('workflow', value)}
                />
                <p className="mt-1.5 text-muted">{WORKFLOW_HINT[workflow]}</p>
            </div>

            <div ref={footerRef} className="space-y-3">
                {saveError && (
                    <p role="alert" className="rounded-[13px] bg-danger-soft px-3.5 py-3 font-medium text-danger">{saveError}</p>
                )}

                {isToday ? (
                    <Button type="submit" size="lg" variant="filled" disabled={isSaving} className="w-full">
                        {isSaving
                            ? 'Guardando…'
                            : batchCount > 1 ? `Crear ${batchCount} tareas` : 'Crear tarea'}
                    </Button>
                ) : (
                    <div className="space-y-3">
                        <p className="flex items-center gap-2 rounded-[13px] bg-warning-soft px-3.5 py-3 font-medium text-warning">
                            <Icon name="warning" size={20} />
                            Se guardará en {formatDateForUI(selectedDate)}
                        </p>
                        <div className="grid grid-cols-2 gap-2.5">
                            <Button size="lg" disabled={isSaving} onClick={() => void saveToday()}>Crear para hoy</Button>
                            <Button size="lg" variant="filled" disabled={isSaving} onClick={() => void saveOnSelectedDate()}>
                                {`Guardar ${formatDayMonth(selectedDate)}`}
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </form>
    );
}

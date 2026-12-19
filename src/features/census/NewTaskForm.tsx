import { zodResolver } from '@hookform/resolvers/zod';
import { useId, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { cn } from '@/lib/cn';
import { formatDateForDB, formatDateForUI, formatDayMonth } from '@/lib/dateUtils';
import { TASK_META } from '@/lib/taskMeta';
import type { NewTask } from '@/services/tasks';
import { TASK_TYPES, type CensusPatient } from '@/types/domain';
import { Icon } from '@/ui/Icon';

const newTaskSchema = z.object({
    patientId: z.string().min(1, 'Por favor selecciona un paciente'),
    type: z.enum(TASK_TYPES),
    workflow: z.enum(['clinical', 'admin']),
    description: z.string().trim().min(3, 'La descripción debe tener al menos 3 caracteres'),
});
type FormValues = z.infer<typeof newTaskSchema>;

const EMPTY_FORM: FormValues = { patientId: '', type: 'lab', workflow: 'clinical', description: '' };
/** "admin" is kept for old tasks; new ones use a specific category. */
const CATEGORIES = TASK_TYPES.filter((type) => type !== 'admin');
const WORKFLOWS = [{ value: 'clinical', label: '3 Checks' }, { value: 'admin', label: '1 Check' }] as const;
const LABEL_CLASS = 'text-xs font-bold text-gray-500 uppercase tracking-wider block mb-2';

interface NewTaskFormProps {
    patients: CensusPatient[];
    selectedDate: Date;
    isToday: boolean;
    /** Resolves to false when the task could not be saved. */
    onCreate: (task: NewTask) => Promise<boolean>;
    onCreated?: () => void;
    /** Called when the user cancels (closes the drawer on mobile). */
    onCancel?: () => void;
    /** Moves the workspace back to today after choosing "Corregir a Hoy". */
    onCorrectedToToday?: () => void;
}

export function NewTaskForm({
    patients, selectedDate, isToday, onCreate, onCreated, onCancel, onCorrectedToToday,
}: NewTaskFormProps) {
    const id = useId();
    const [isSaving, setIsSaving] = useState(false);
    /** Day (YYYY-MM-DD) for which the non-today confirmation banner is open. */
    const [confirmingDay, setConfirmingDay] = useState<string | null>(null);
    const { register, handleSubmit, reset, control, formState: { errors } } = useForm<FormValues>({
        resolver: zodResolver(newTaskSchema),
        defaultValues: EMPTY_FORM,
    });
    // Controlled: the list is empty while a day loads, and the browser would forget the choice.
    const patientId = useWatch({ control, name: 'patientId' });
    const selectedDay = formatDateForDB(selectedDate);
    const isConfirmingDate = !isToday && confirmingDay === selectedDay;

    const create = async (values: FormValues, date: Date, didCorrectToToday = false) => {
        if (isSaving) return;
        if (!patients.some((patient) => patient.id === values.patientId)) {
            toast.error('Esa cama ya no está en este servicio');
            return;
        }
        setIsSaving(true);
        const isCreated = await onCreate({ ...values, dueDate: formatDateForDB(date) });
        setIsSaving(false);
        if (!isCreated) return; // keeps what was typed
        setConfirmingDay(null);
        reset(EMPTY_FORM);
        if (didCorrectToToday) onCorrectedToToday?.();
        onCreated?.();
    };

    const onSubmit = handleSubmit(async (values) => {
        if (isSaving) return;
        if (isToday) await create(values, selectedDate);
        else setConfirmingDay(selectedDay);
    });

    const confirmForToday = handleSubmit((values) => create(values, new Date(), true));
    const confirmForSelectedDate = handleSubmit((values) => create(values, selectedDate));

    const cancelForm = () => {
        setConfirmingDay(null);
        reset(EMPTY_FORM);
        onCancel?.();
    };

    return (
        <div className={cn('flex flex-col h-full', isToday ? 'bg-surface-light' : 'bg-gradient-to-b from-amber-50/80 to-amber-50/40')}>
            <div className="p-6 border-b border-gray-200">
                <h2 className="text-xl font-bold leading-tight mb-1">Añadir Tarea</h2>
                <p className="text-sm text-gray-500">Asignar tareas rápidamente.</p>
            </div>

            {!isToday && (
                <div className="bg-amber-100/80 px-6 py-3 border-b-2 border-amber-300 flex items-center gap-3">
                    <div className="bg-amber-200 rounded-full size-8 flex items-center justify-center animate-pulse">
                        <Icon name="calendar_month" className="text-amber-700" />
                    </div>
                    <p className="flex flex-col">
                        <span className="text-[10px] font-medium text-amber-600 uppercase tracking-wider">Creando para:</span>
                        <span className="text-sm font-bold text-amber-900">{formatDateForUI(selectedDate)}</span>
                    </p>
                </div>
            )}

            <form onSubmit={onSubmit} className="p-6 flex-1 overflow-y-auto space-y-6">
                <div>
                    <label htmlFor={`${id}-patient`} className={LABEL_CLASS}>Paciente / Cama</label>
                    <select
                        id={`${id}-patient`}
                        {...register('patientId')}
                        value={patientId}
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg py-2.5 px-3 text-sm font-medium focus:ring-1 focus:ring-primary focus:border-primary outline-none cursor-pointer appearance-none hover:bg-gray-100 hover:border-gray-300 transition-colors"
                    >
                        <option value="">Seleccionar cama...</option>
                        {patients.map(({ id: bedId, bedNumber, diagnosis }) => (
                            <option key={bedId} value={bedId}>
                                Cama {bedNumber} – {diagnosis || 'Sin diagnóstico'}
                            </option>
                        ))}
                    </select>
                    {errors.patientId && <p role="alert" className="mt-1 text-red-500 text-xs">{errors.patientId.message}</p>}
                </div>

                <fieldset>
                    <legend className={LABEL_CLASS}>Categoría</legend>
                    <div className="flex flex-wrap gap-x-3 gap-y-4 py-1">
                        {CATEGORIES.map((type) => (
                            <label key={type} className="cursor-pointer">
                                <input type="radio" value={type} {...register('type')} className="peer sr-only" />
                                <span className="px-3 py-1.5 rounded-full border border-gray-200 bg-white text-xs font-medium text-gray-700 hover:bg-gray-50 hover:border-gray-300 hover:text-gray-900 peer-checked:bg-primary peer-checked:text-white peer-checked:border-primary peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 transition-all">
                                    {TASK_META[type].label}
                                </span>
                            </label>
                        ))}
                    </div>
                </fieldset>

                <fieldset>
                    <legend className={LABEL_CLASS}>Tipo de Tarea</legend>
                    <div className="grid grid-cols-2 gap-3">
                        {WORKFLOWS.map(({ value, label }) => (
                            <label
                                key={value}
                                className="flex items-center gap-3 p-3 rounded-lg border border-gray-200 hover:bg-gray-50 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5 transition-all text-sm font-bold"
                            >
                                <input type="radio" value={value} {...register('workflow')} className="accent-primary" />
                                {label}
                            </label>
                        ))}
                    </div>
                </fieldset>

                <div>
                    <label htmlFor={`${id}-description`} className={LABEL_CLASS}>Descripción</label>
                    <textarea
                        id={`${id}-description`}
                        rows={4}
                        placeholder="Ej: IC a Cardiología por riesgo quirúrgico..."
                        {...register('description')}
                        className="w-full bg-gray-50 border border-gray-200 rounded-lg p-3 text-sm focus:ring-1 focus:ring-primary focus:border-primary outline-none resize-none placeholder-gray-400 transition-all"
                    />
                    {errors.description && <p role="alert" className="text-red-500 text-xs">{errors.description.message}</p>}
                </div>

                {isConfirmingDate ? (
                    <div role="alert" className="bg-amber-50 border border-amber-200 rounded-lg p-3">
                        <div className="flex items-start gap-2 mb-3">
                            <Icon name="warning" className="text-amber-600" />
                            <p className="text-[10px] text-amber-700 leading-tight">
                                <strong className="block text-xs text-amber-800">¡Revisa la fecha!</strong>
                                Estás creando esta tarea para <strong>{formatDateForUI(selectedDate)}</strong>, no para Hoy.
                            </p>
                        </div>
                        <div className="flex gap-2">
                            <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => void confirmForToday()}
                                className="flex-1 bg-white border border-amber-300 shadow-sm text-xs font-bold text-amber-800 py-2 rounded hover:bg-amber-50 transition-colors disabled:opacity-50"
                            >
                                Corregir a Hoy
                            </button>
                            <button
                                type="button"
                                disabled={isSaving}
                                onClick={() => void confirmForSelectedDate()}
                                className="flex-1 bg-amber-600 hover:bg-amber-700 text-xs font-bold text-white py-2 rounded shadow-sm transition-colors disabled:opacity-50"
                            >
                                Guardar en {formatDateForUI(selectedDate)}
                            </button>
                        </div>
                        <button
                            type="button"
                            onClick={() => setConfirmingDay(null)}
                            className="w-full text-center text-[10px] text-gray-500 hover:text-gray-700 mt-2 underline"
                        >
                            Cancelar
                        </button>
                    </div>
                ) : (
                    <div className="flex items-center justify-between">
                        <button
                            type="button"
                            onClick={cancelForm}
                            className="text-sm font-bold text-gray-500 hover:text-gray-900 px-4 py-2 transition-colors"
                        >
                            Cancelar
                        </button>
                        <button
                            type="submit"
                            disabled={isSaving}
                            className={cn(
                                'disabled:opacity-50 text-white text-sm font-bold px-6 py-2.5 rounded-lg shadow-sm transition-all flex items-center gap-2',
                                isToday ? 'bg-primary hover:bg-primary-hover shadow-primary/30' : 'bg-amber-600 hover:bg-amber-700 shadow-amber-600/30',
                            )}
                        >
                            {isSaving ? 'Guardando...' : (
                                <>
                                    {isToday ? 'Aceptar' : `Guardar ${formatDayMonth(selectedDate)}`}
                                    <Icon name="arrow_forward" />
                                </>
                            )}
                        </button>
                    </div>
                )}
            </form>
        </div>
    );
}

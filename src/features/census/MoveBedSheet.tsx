import { useId, useState, type FormEvent } from 'react';
import type { CensusPatient } from '@/types/domain';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Sheet } from '@/ui/Sheet';
import { useCloseSheet } from '@/ui/useCloseSheet';

interface MoveBedFormProps {
    patient: CensusPatient;
    patients: CensusPatient[];
    onMove: (patient: CensusPatient, targetBedNumber: string) => Promise<boolean>;
}

function MoveBedForm({ patient, patients, onMove }: MoveBedFormProps) {
    const id = useId();
    const close = useCloseSheet();
    const [targetInput, setTargetInput] = useState('');
    const [isSaving, setIsSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const others = patients.filter((item) => item.id !== patient.id);
    const trimmed = targetInput.trim();

    const submitMove = async (targetBed: string) => {
        if (isSaving) return;
        const clean = targetBed.trim();
        setError(null);
        if (!clean) {
            setError('Escribe un número de cama');
            return;
        }
        if (clean.length > 20) {
            setError('Máximo 20 caracteres');
            return;
        }
        if (clean === patient.bedNumber) {
            close();
            return;
        }
        setIsSaving(true);
        const ok = await onMove(patient, clean);
        setIsSaving(false);
        if (!ok) {
            setError('No se pudo trasladar. Revisa tu conexión e inténtalo de nuevo.');
            return;
        }
        close();
    };

    const handleSubmit = (event: FormEvent) => {
        event.preventDefault();
        void submitMove(trimmed);
    };

    return (
        <div className="space-y-4">
            <form onSubmit={handleSubmit} className="space-y-2.5">
                <label htmlFor={id} className="block font-semibold text-muted">Nuevo número de cama</label>
                <div className="flex gap-2">
                    <input
                        id={id}
                        data-autofocus
                        type="text"
                        maxLength={20}
                        value={targetInput}
                        onChange={(event) => setTargetInput(event.target.value)}
                        placeholder="Ej. 94 o UCI-2"
                        className="min-w-0 flex-1 rounded-[13px] bg-fill px-3.5 py-2.5 text-base placeholder:text-muted"
                    />
                    <Button type="submit" variant="filled" disabled={isSaving || !trimmed}>
                        {isSaving ? 'Moviendo…' : 'Mover'}
                    </Button>
                </div>
            </form>

            {error && (
                <p role="alert" className="rounded-[13px] bg-danger-soft px-3.5 py-3 font-medium text-danger">{error}</p>
            )}

            {others.length > 0 && (
                <div>
                    <p className="mb-2 font-semibold text-muted">O intercambiar con cama existente</p>
                    <ul className="max-h-[36dvh] divide-y divide-separator overflow-y-auto rounded-[16px] bg-fill">
                        {others.map((other) => {
                            const isEmpty = !other.diagnosis && other.tasks.length === 0;
                            return (
                                <li key={other.id}>
                                    <button
                                        type="button"
                                        disabled={isSaving}
                                        onClick={() => void submitMove(other.bedNumber)}
                                        className="flex min-h-12 w-full items-center gap-3 px-3.5 py-2 text-left hover:bg-fill-strong disabled:opacity-45"
                                    >
                                        <span className="shrink-0 font-bold tabular-nums">{other.bedNumber}</span>
                                        <span className="min-w-0 flex-1 truncate text-sm text-muted">
                                            {other.diagnosis || (isEmpty ? 'Cama libre' : 'Sin diagnóstico')}
                                        </span>
                                        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-primary">
                                            <Icon name="swap_horiz" size={16} />
                                            {isEmpty ? 'Ocupar' : 'Intercambiar'}
                                        </span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}
        </div>
    );
}

interface MoveBedSheetProps extends MoveBedFormProps {
    anchor: DOMRect;
    onClose: () => void;
}

export function MoveBedSheet({ anchor, onClose, ...form }: MoveBedSheetProps) {
    return (
        <Sheet title="Trasladar de cama" subtitle={`Desde cama ${form.patient.bedNumber}`} anchor={anchor} onClose={onClose}>
            <MoveBedForm {...form} />
        </Sheet>
    );
}

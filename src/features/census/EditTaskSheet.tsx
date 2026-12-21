import { useId, useState, type FormEvent } from 'react';
import type { PatientTask } from '@/types/domain';
import { Button } from '@/ui/Button';
import { Sheet } from '@/ui/Sheet';
import { useCloseSheet } from '@/ui/useCloseSheet';

interface EditTaskFormProps {
    task: PatientTask;
    onSave: (description: string) => void;
    onDelete: () => void;
}

function EditTaskForm({ task, onSave, onDelete }: EditTaskFormProps) {
    const id = useId();
    const close = useCloseSheet();
    const [text, setText] = useState(task.description);
    const description = text.trim();

    const save = (event?: FormEvent) => {
        event?.preventDefault();
        if (!description) return;
        if (description !== task.description) onSave(description);
        close();
    };

    return (
        <form onSubmit={save}>
            <label htmlFor={id} className="sr-only">Descripción de la tarea</label>
            <textarea
                id={id}
                data-autofocus
                rows={2}
                maxLength={500}
                value={text}
                onChange={(event) => setText(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
                    event.preventDefault();
                    save();
                }}
                className="block w-full resize-none rounded-[13px] bg-fill px-3.5 py-3 text-base"
            />
            <div className="mt-4 grid grid-cols-2 gap-2.5">
                <Button
                    size="lg"
                    variant="dangerSoft"
                    onClick={() => {
                        close();
                        onDelete();
                    }}
                >
                    Borrar
                </Button>
                <Button size="lg" variant="filled" type="submit" disabled={!description}>Guardar</Button>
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

import { Sheet } from '@/ui/Sheet';
import { useCloseSheet } from '@/ui/useCloseSheet';
import { NewTaskForm, type NewTaskFormProps } from './NewTaskForm';

function ClosingForm(props: NewTaskFormProps) {
    return <NewTaskForm {...props} onCreated={useCloseSheet()} />;
}

interface NewTaskSheetProps extends Omit<NewTaskFormProps, 'onCreated'> {
    anchor: DOMRect;
    onClose: () => void;
}

export function NewTaskSheet({ anchor, onClose, ...form }: NewTaskSheetProps) {
    const patient = form.patients.find(({ id }) => id === form.patientId);

    return (
        <Sheet
            title={patient ? `Tarea para ${patient.bedNumber}` : 'Nueva tarea'}
            subtitle={patient?.diagnosis || undefined}
            anchor={anchor}
            onClose={onClose}
        >
            <ClosingForm {...form} />
        </Sheet>
    );
}

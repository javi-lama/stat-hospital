import { useState } from 'react';
import { toast } from 'sonner';
import type { CensusPatient } from '@/types/domain';
import { Button } from '@/ui/Button';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { Sheet } from '@/ui/Sheet';
import { useCloseSheet } from '@/ui/useCloseSheet';
import { generateHandoffText, type HandoffMode } from './handoffGenerator';

const MODES: readonly { value: HandoffMode; label: string }[] = [
    { value: 'missing', label: 'Solo pendientes' },
    { value: 'all', label: 'Todas' },
];

function Handoff({ patients }: { patients: CensusPatient[] }) {
    const close = useCloseSheet();
    const [mode, setMode] = useState<HandoffMode>('missing');
    const [hasFailed, setHasFailed] = useState(false);
    const text = generateHandoffText(patients, mode);

    const copy = async () => {
        setHasFailed(false);
        try {
            await navigator.clipboard.writeText(text);
            toast.success('Entrega copiada');
            close();
        } catch (error) {
            console.error('[handoff] copy failed:', error);
            setHasFailed(true);
        }
    };

    return (
        <>
            <SegmentedControl label="Tareas del reporte" options={MODES} value={mode} onChange={setMode} />
            <div
                tabIndex={0}
                role="region"
                aria-label="Texto de la entrega"
                className="my-3 max-h-[46dvh] overflow-y-auto rounded-[14px] bg-fill p-3.5 text-sm leading-normal whitespace-pre-wrap select-text wrap-anywhere"
            >
                {text || 'No hay tareas pendientes para entregar.'}
            </div>
            {hasFailed && (
                <p role="alert" className="mb-3 text-sm text-danger">No se pudo copiar. Selecciona el texto y cópialo a mano.</p>
            )}
            <Button size="lg" variant="filled" icon="content_copy" disabled={!text} onClick={() => void copy()} className="w-full">
                Copiar
            </Button>
        </>
    );
}

interface HandoffSheetProps {
    patients: CensusPatient[];
    anchor: DOMRect;
    onClose: () => void;
}

/** Shift handoff: shows the text before it is copied into a chat. */
export function HandoffSheet({ patients, anchor, onClose }: HandoffSheetProps) {
    return (
        <Sheet title="Entregar guardia" anchor={anchor} onClose={onClose}>
            <Handoff patients={patients} />
        </Sheet>
    );
}

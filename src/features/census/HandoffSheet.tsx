import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { formatDateForDB, formatDateForUI } from '@/lib/dateUtils';
import { listTracking } from '@/services/tracking';
import type { CensusPatient, DailyTracking } from '@/types/domain';
import { Button } from '@/ui/Button';
import { SegmentedControl } from '@/ui/SegmentedControl';
import { Sheet } from '@/ui/Sheet';
import { useCloseSheet } from '@/ui/useCloseSheet';
import { generateHandoffText, type HandoffMode } from './handoffGenerator';

const MODES: readonly { value: HandoffMode; label: string }[] = [
    { value: 'missing', label: 'Solo pendientes' },
    { value: 'all', label: 'Todas' },
];

const TOGGLE_PILL = 'press rounded-full px-3 py-1.5 text-sm font-semibold transition-colors';

interface HandoffProps {
    patients: CensusPatient[];
    wardId: string;
    wardName: string;
    selectedDate: Date;
}

function Handoff({ patients, wardId, wardName, selectedDate }: HandoffProps) {
    const close = useCloseSheet();
    const [mode, setMode] = useState<HandoffMode>('missing');
    const [includeDiagnosis, setIncludeDiagnosis] = useState(true);
    const [includeTracking, setIncludeTracking] = useState(false);
    const [hasFailed, setHasFailed] = useState(false);
    const [trackingState, setTrackingState] = useState<{
        key: string;
        data?: ReadonlyMap<string, DailyTracking>;
        failed?: boolean;
    } | null>(null);

    const day = formatDateForDB(selectedDate);
    const trackingKey = `${wardId}|${day}`;

    useEffect(() => {
        if (!includeTracking) return;
        const controller = new AbortController();
        listTracking(wardId, day, controller.signal)
            .then((data) => {
                if (!controller.signal.aborted) setTrackingState({ key: trackingKey, data });
            })
            .catch((error) => {
                if (controller.signal.aborted) return;
                console.error('[handoff] tracking load failed:', error);
                setTrackingState({ key: trackingKey, failed: true });
            });
        return () => controller.abort();
    }, [includeTracking, wardId, day, trackingKey]);

    const tracking = includeTracking && trackingState?.key === trackingKey ? trackingState.data : undefined;
    const isTrackingLoading = includeTracking && trackingState?.key !== trackingKey;
    const trackingFailed = includeTracking && trackingState?.key === trackingKey && trackingState.failed;

    const text = generateHandoffText(patients, mode, {
        wardName,
        dateLabel: formatDateForUI(selectedDate),
        includeDiagnosis,
        tracking,
    });

    const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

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

    const share = async () => {
        setHasFailed(false);
        try {
            await navigator.share({ title: `Entrega ${wardName}`, text });
            close();
        } catch (error) {
            if (error instanceof DOMException && error.name === 'AbortError') return;
            console.error('[handoff] share failed:', error);
            setHasFailed(true);
        }
    };

    return (
        <>
            <SegmentedControl label="Tareas del reporte" options={MODES} value={mode} onChange={setMode} />

            <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-label="Incluir en el reporte">
                <button
                    type="button"
                    aria-pressed={includeDiagnosis}
                    onClick={() => setIncludeDiagnosis((prev) => !prev)}
                    className={`${TOGGLE_PILL} ${includeDiagnosis ? 'bg-primary text-on-primary' : 'bg-fill text-muted hover:bg-fill-strong'}`}
                >
                    Diagnóstico
                </button>
                <button
                    type="button"
                    aria-pressed={includeTracking}
                    onClick={() => setIncludeTracking((prev) => !prev)}
                    className={`${TOGGLE_PILL} ${includeTracking ? 'bg-primary text-on-primary' : 'bg-fill text-muted hover:bg-fill-strong'}`}
                >
                    {isTrackingLoading ? 'Cargando EVOS/BH…' : 'EVOS y BH'}
                </button>
            </div>

            {trackingFailed && (
                <p role="alert" className="mt-2 text-sm text-danger">No se pudo cargar EVOS y BH.</p>
            )}

            <div
                tabIndex={0}
                role="region"
                aria-label="Texto de la entrega"
                className="my-3 max-h-[42dvh] overflow-y-auto rounded-[14px] bg-fill p-3.5 text-sm leading-normal whitespace-pre-wrap select-text wrap-anywhere"
            >
                {text || 'No hay tareas pendientes para entregar.'}
            </div>
            {hasFailed && (
                <p role="alert" className="mb-3 text-sm text-danger">No se pudo copiar o compartir. Selecciona el texto y cópialo a mano.</p>
            )}
            <div className={canShare ? 'grid grid-cols-2 gap-2.5' : undefined}>
                {canShare && (
                    <Button size="lg" icon="share" disabled={!text} onClick={() => void share()} className="w-full">
                        Compartir
                    </Button>
                )}
                <Button size="lg" variant="filled" icon="content_copy" disabled={!text} onClick={() => void copy()} className="w-full">
                    Copiar
                </Button>
            </div>
        </>
    );
}

interface HandoffSheetProps extends HandoffProps {
    anchor: DOMRect;
    onClose: () => void;
}

/** Shift handoff: shows the text before it is copied or shared into a chat. */
export function HandoffSheet({ anchor, onClose, ...handoff }: HandoffSheetProps) {
    return (
        <Sheet title="Entregar guardia" anchor={anchor} onClose={onClose}>
            <Handoff {...handoff} />
        </Sheet>
    );
}

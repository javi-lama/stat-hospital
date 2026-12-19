import { memo } from 'react';
import { cn } from '@/lib/cn';
import type { DailyTracking } from '@/types/domain';
import { Icon } from '@/ui/Icon';
import { InlineInput } from '@/ui/InlineInput';
import type { EvosBhActions } from './useEvosBh';

export const GRID_CLASS = 'grid grid-cols-[60px_80px_80px_1fr] md:grid-cols-[80px_1fr_130px_130px_160px] px-4';

interface TrackingRowProps {
    patientId: string;
    bedNumber: string;
    diagnosis: string;
    tracking: DailyTracking;
    setField: EvosBhActions['setField'];
}

function CheckButton({ isDone, label, onToggle }: { isDone: boolean; label: string; onToggle: () => void }) {
    return (
        <div className="flex justify-center">
            <button
                type="button"
                role="checkbox"
                aria-checked={isDone}
                aria-label={label}
                onClick={onToggle}
                className={cn(
                    'size-10 md:size-11 rounded-lg border-2 flex items-center justify-center transition-all active:scale-95',
                    isDone
                        ? 'bg-primary border-primary text-white shadow-md shadow-primary/20'
                        : 'bg-white border-slate-200 text-transparent hover:border-slate-300 hover:bg-slate-50',
                )}
            >
                <Icon name="check" />
            </button>
        </div>
    );
}

export const TrackingRow = memo(function TrackingRow({ patientId, bedNumber, diagnosis, tracking, setField }: TrackingRowProps) {
    const { bhDone, evosDone, assignedMd } = tracking;

    return (
        <div className={cn(GRID_CLASS, 'items-center py-3 md:py-4 border-b border-slate-100 hover:bg-slate-50 transition-colors')}>
            <div className="text-center font-bold text-slate-800 text-base">{bedNumber}</div>
            <div className="hidden md:block font-medium text-base text-slate-700 pr-4 break-words min-w-0">
                {diagnosis || 'Sin diagnóstico'}
            </div>
            <CheckButton
                isDone={bhDone}
                label={`Balance de la cama ${bedNumber}`}
                onToggle={() => void setField(patientId, 'bhDone', !bhDone, bhDone)}
            />
            <CheckButton
                isDone={evosDone}
                label={`Evolución de la cama ${bedNumber}`}
                onToggle={() => void setField(patientId, 'evosDone', !evosDone, evosDone)}
            />
            <InlineInput
                value={assignedMd ?? ''}
                label={`Encargado de la cama ${bedNumber}`}
                placeholder="Dr. / Dra."
                onSave={(name) => void setField(patientId, 'assignedMd', name || null, assignedMd)}
                className="w-full min-w-0 border border-slate-200 bg-white rounded-md px-2 md:px-3 py-1.5 text-xs md:text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors"
            />
        </div>
    );
});

import { memo } from 'react';
import { cn } from '@/lib/cn';
import type { DailyTracking } from '@/types/domain';
import { Icon } from '@/ui/Icon';
import type { IconName } from '@/ui/iconNames';
import { InlineInput } from '@/ui/InlineInput';
import type { EvosBhActions } from './useEvosBh';

/** Phones: bed and person in one column, then the two checks. From `sm` everything is in one line. */
export const GRID_CLASS = 'grid grid-cols-[minmax(0,1fr)_62px_62px] items-center gap-x-2.5 px-4 sm:grid-cols-[minmax(0,1fr)_150px_52px_52px] sm:gap-x-3.5 lg:grid-cols-[minmax(0,1fr)_190px_132px_138px]';

interface TrackingRowProps {
    patientId: string;
    bedNumber: string;
    diagnosis: string;
    tracking: DailyTracking;
    listId?: string;
    remoteMarkKey?: number;
    setField: EvosBhActions['setField'];
}

interface CheckButtonProps {
    isDone: boolean;
    icon: IconName;
    name: string;
    bedNumber: string;
    onToggle: () => void;
}

function CheckButton({ isDone, icon, name, bedNumber, onToggle }: CheckButtonProps) {
    return (
        <button
            type="button"
            role="checkbox"
            aria-checked={isDone}
            aria-label={`${name} de la cama ${bedNumber}`}
            title={name}
            onClick={onToggle}
            className={cn(
                'press flex min-h-11 items-center justify-center gap-2 rounded-[13px] font-semibold max-sm:row-span-2 max-sm:min-h-12 lg:justify-start lg:px-3',
                isDone ? 'bg-primary text-on-primary' : 'bg-fill text-muted hover:bg-fill-strong hover:text-ink',
            )}
        >
            <span className="grid place-items-center *:col-start-1 *:row-start-1 *:transition *:duration-160 *:ease-out motion-reduce:*:transition-opacity">
                <Icon name={icon} size={22} className={cn(isDone && 'opacity-0')} />
                <Icon name="check" size={22} className={cn(!isDone && 'scale-60 opacity-0')} />
            </span>
            <span className="hidden lg:inline">{name}</span>
        </button>
    );
}

export const TrackingRow = memo(function TrackingRow({
    patientId, bedNumber, diagnosis, tracking, listId, remoteMarkKey, setField,
}: TrackingRowProps) {
    const { bhDone, evosDone, assignedMd } = tracking;

    return (
        <li className={cn(GRID_CLASS, 'relative py-2.5')}>
            <h2 className="flex min-w-0 items-baseline gap-3 max-sm:gap-2">
                <span className="shrink-0 text-xl font-bold tracking-[-0.015em] tabular-nums sm:min-w-12">{bedNumber}</span>
                <span className="truncate text-muted">{diagnosis || 'Sin diagnóstico'}</span>
            </h2>
            <InlineInput
                value={assignedMd ?? ''}
                label={`Encargado de la cama ${bedNumber}`}
                maxLength={120}
                listId={listId}
                placeholder="Encargado"
                onSave={(name) => void setField(patientId, 'assignedMd', name || null, assignedMd)}
                className="min-h-9 w-full min-w-0 rounded-[10px] bg-fill px-3 text-base placeholder:text-muted max-sm:order-1 max-sm:mt-1.5 sm:min-h-10 sm:text-[15px]"
            />
            <CheckButton
                isDone={bhDone}
                icon="water_drop"
                name="Balance"
                bedNumber={bedNumber}
                onToggle={() => void setField(patientId, 'bhDone', !bhDone, bhDone)}
            />
            <CheckButton
                isDone={evosDone}
                icon="assignment"
                name="Evolución"
                bedNumber={bedNumber}
                onToggle={() => void setField(patientId, 'evosDone', !evosDone, evosDone)}
            />
            {remoteMarkKey !== undefined && (
                <span key={remoteMarkKey} aria-hidden="true" className="pointer-events-none absolute inset-0 animate-wash bg-primary-soft" />
            )}
        </li>
    );
});

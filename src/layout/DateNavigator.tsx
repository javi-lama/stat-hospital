import { cn } from '@/lib/cn';
import { formatDateForDB, formatDateForUI } from '@/lib/dateUtils';
import { Icon } from '@/ui/Icon';

interface DateNavigatorProps {
    date: Date;
    today: string;
    /** Moves the given number of days. */
    onMove: (days: number) => void;
    /** Jumps back to today when viewing another day. */
    onToday?: () => void;
}

const ARROW_CLASS = 'press relative grid w-10 h-10 place-items-center rounded-full after:absolute after:-inset-y-1 after:inset-x-0';

/** Day selector. Amber whenever the day on screen is not today. */
export function DateNavigator({ date, today, onMove, onToday }: DateNavigatorProps) {
    const isToday = formatDateForDB(date) === today;
    const label = formatDateForUI(date, today);

    return (
        <div
            className={cn(
                'flex shrink-0 items-center rounded-full transition-colors duration-200',
                isToday ? 'bg-fill' : 'bg-warning-soft text-warning inset-ring-2 inset-ring-warning',
            )}
        >
            <button type="button" aria-label="Día anterior" onClick={() => onMove(-1)} className={ARROW_CLASS}>
                <Icon name="chevron_left" size={22} />
            </button>
            {!isToday && onToday ? (
                <button
                    type="button"
                    onClick={onToday}
                    aria-label={`Volver a hoy (viendo ${label})`}
                    title="Volver a hoy"
                    className="press min-w-23 rounded-full px-1.5 py-1 text-center font-semibold whitespace-nowrap"
                >
                    {label}
                </button>
            ) : (
                <span aria-live="polite" className="min-w-23 text-center font-semibold whitespace-nowrap">
                    {label}
                </span>
            )}
            <button type="button" aria-label="Día siguiente" onClick={() => onMove(1)} className={ARROW_CLASS}>
                <Icon name="chevron_right" size={22} />
            </button>
        </div>
    );
}

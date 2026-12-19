import { cn } from '@/lib/cn';
import { formatDateForDB, formatDateForUI } from '@/lib/dateUtils';
import { Icon } from '@/ui/Icon';

interface DateNavigatorProps {
    date: Date;
    today: string;
    /** Moves the given number of days. */
    onMove: (days: number) => void;
}

/** Day selector. Amber whenever the day on screen is not today. */
export function DateNavigator({ date, today, onMove }: DateNavigatorProps) {
    const isToday = formatDateForDB(date) === today;
    const arrowClass = 'px-2 h-full hover:bg-slate-100 transition-colors flex items-center';

    return (
        <div
            className={cn(
                'flex items-center rounded-full shadow-sm p-1 h-9 shrink-0 transition-colors',
                isToday ? 'bg-white border border-slate-200 text-primary' : 'bg-amber-50 border-2 border-amber-400 text-amber-700',
            )}
        >
            <button type="button" aria-label="Día anterior" onClick={() => onMove(-1)} className={cn(arrowClass, 'rounded-l-full')}>
                <Icon name="chevron_left" />
            </button>
            <span aria-live="polite" className="px-1 sm:px-3 text-sm font-bold min-w-[100px] text-center uppercase tracking-wide whitespace-nowrap">
                {formatDateForUI(date, today)}
            </span>
            <button type="button" aria-label="Día siguiente" onClick={() => onMove(1)} className={cn(arrowClass, 'rounded-r-full')}>
                <Icon name="chevron_right" />
            </button>
        </div>
    );
}

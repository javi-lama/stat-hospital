import { percent } from '@/lib/progressUtils';
import { CircularProgress } from '@/ui/CircularProgress';
import { Icon } from '@/ui/Icon';
import type { IconName } from '@/ui/iconNames';

interface TrackingStatCardProps {
    /** "Balances" */
    name: string;
    /** "% Balances Completos" */
    title: string;
    /** "Listos" or "Listas" */
    doneLabel: string;
    icon: IconName;
    done: number;
    total: number;
}

/** Share of beds done: compact up to xl, full size in the side column from there. */
export function TrackingStatCard({ name, title, doneLabel, icon, done, total }: TrackingStatCardProps) {
    const percentage = percent(done, total);

    return (
        <section aria-label={title} className="bg-white rounded-xl shadow-sm border border-border-light p-3 xl:p-6">
            <div className="flex items-center gap-2.5 xl:hidden">
                <CircularProgress percentage={percentage} size={48} strokeWidth={5}>
                    <span className="text-xs font-bold text-slate-800">{percentage}%</span>
                </CircularProgress>
                <div className="min-w-0">
                    <p className="text-[11px] sm:text-xs font-bold text-slate-700 uppercase truncate">{name}</p>
                    <p className="text-[10px] text-slate-400">{done}/{total} {doneLabel}</p>
                </div>
            </div>

            <div className="hidden xl:flex flex-col items-center gap-6">
                <div className="w-full flex justify-between items-center">
                    <h3 className="font-bold text-sm text-slate-800 uppercase tracking-wide">{title}</h3>
                    <Icon name={icon} className="text-primary" />
                </div>
                <CircularProgress percentage={percentage} size={128} strokeWidth={12}>
                    <span className="text-3xl font-bold text-slate-800">{percentage}%</span>
                    <span className="text-[10px] uppercase font-bold text-slate-400">{doneLabel}</span>
                </CircularProgress>
                <p className="text-xs font-medium text-slate-400">{done}/{total} {name} {doneLabel}</p>
            </div>
        </section>
    );
}

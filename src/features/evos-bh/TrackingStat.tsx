import { percent } from '@/lib/progressUtils';
import { ProgressRing } from '@/ui/ProgressRing';

interface TrackingStatProps {
    /** "Balances" */
    name: string;
    done: number;
    total: number;
}

/** Share of the beds that are done. */
export function TrackingStat({ name, done, total }: TrackingStatProps) {
    const percentage = percent(done, total);

    return (
        <div className="flex items-center gap-3">
            <ProgressRing percentage={percentage} size={52} label={`${name}: ${percentage}%`}>{percentage}%</ProgressRing>
            <p>
                <span className="block font-semibold">{name}</span>
                <span className="text-[13px] text-muted tabular-nums">{done} de {total}</span>
            </p>
        </div>
    );
}

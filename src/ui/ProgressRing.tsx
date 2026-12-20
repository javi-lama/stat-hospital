import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from './Icon';

interface ProgressRingProps {
    percentage: number;
    /** Diameter in pixels. */
    size?: number;
    /** Accessible name, such as "3 de 6 pasos". */
    label: string;
    /** Shown in the center until it is complete. */
    children?: ReactNode;
}

/** Progress that closes into a green check. */
export function ProgressRing({ percentage, size = 38, label, children }: ProgressRingProps) {
    const isComplete = percentage >= 100;
    const circle = { cx: 19, cy: 19, r: 16, fill: 'none', stroke: 'currentColor', strokeWidth: 3.6, pathLength: 100 };

    return (
        <div
            role="img"
            aria-label={label}
            className={cn('relative grid shrink-0 place-items-center text-xs font-bold tabular-nums', isComplete && 'text-success')}
            style={{ width: size, height: size }}
        >
            <svg viewBox="0 0 38 38" aria-hidden="true" className="absolute inset-0 -rotate-90">
                <circle {...circle} className="text-fill-strong" />
                <circle
                    {...circle}
                    strokeLinecap="round"
                    strokeDasharray={100}
                    strokeDashoffset={100 - percentage}
                    className={cn(
                        'transition-[stroke-dashoffset,color,opacity] duration-420 ease-out motion-reduce:transition-none',
                        isComplete ? 'text-success' : 'text-primary',
                        percentage === 0 && 'opacity-0', // a round cap would still draw a dot
                    )}
                />
            </svg>
            <span className={cn('col-start-1 row-start-1 transition-opacity duration-150', isComplete && 'opacity-0')}>{children}</span>
            <Icon
                name="check"
                size={Math.round(size * 0.52)}
                className={cn(
                    'col-start-1 row-start-1 transition duration-300 ease-out motion-reduce:transition-opacity',
                    !isComplete && 'scale-60 opacity-0',
                )}
            />
        </div>
    );
}

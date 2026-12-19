import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

interface CircularProgressProps {
    percentage: number;
    /** Diameter in pixels. */
    size: number;
    strokeWidth: number;
    className?: string;
    trackClassName?: string;
    /** Shown in the center. */
    children: ReactNode;
}

export function CircularProgress({
    percentage, size, strokeWidth, className = 'text-primary', trackClassName = 'text-slate-100', children,
}: CircularProgressProps) {
    const radius = (size - strokeWidth) / 2;
    const circumference = 2 * Math.PI * radius;
    const circle = { cx: size / 2, cy: size / 2, r: radius, strokeWidth, fill: 'transparent', stroke: 'currentColor' };

    return (
        <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
            <svg className="size-full -rotate-90" aria-hidden="true">
                <circle {...circle} className={trackClassName} />
                <circle
                    {...circle}
                    className={cn('transition-all duration-700 ease-out', className)}
                    strokeDasharray={circumference}
                    strokeDashoffset={circumference * (1 - percentage / 100)}
                    strokeLinecap="round"
                />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">{children}</div>
        </div>
    );
}

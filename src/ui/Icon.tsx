import type { Ref } from 'react';
import { cn } from '@/lib/cn';
import type { IconName } from './iconNames';

interface IconProps {
    name: IconName;
    /** Pixel size when 24px is too large (Google's unlayered stylesheet beats Tailwind size classes). */
    size?: number;
    className?: string;
    ref?: Ref<HTMLSpanElement>;
}

/** Decorative: name the control that contains it, not the icon. */
export function Icon({ name, size, className, ref }: IconProps) {
    return (
        <span
            ref={ref}
            aria-hidden="true"
            style={size ? { fontSize: size } : undefined}
            className={cn('material-symbols-rounded select-none', className)}
        >
            {name}
        </span>
    );
}

import type { Ref } from 'react';
import { cn } from '@/lib/cn';
import type { IconName } from './iconNames';

interface IconProps {
    name: IconName;
    className?: string;
    ref?: Ref<HTMLSpanElement>;
}

/**
 * Decorative: name the control that contains it, not the icon.
 * Always 24px and regular weight: Google's stylesheet is not in a cascade layer, so it wins over
 * Tailwind's size, weight and display classes. Colors and transforms work.
 */
export function Icon({ name, className, ref }: IconProps) {
    return <span ref={ref} aria-hidden="true" className={cn('material-symbols-outlined', className)}>{name}</span>;
}

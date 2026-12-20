import type { ComponentProps } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from './Icon';
import type { IconName } from './iconNames';

const VARIANTS = {
    soft: 'bg-fill hover:bg-fill-strong',
    filled: 'bg-primary text-on-primary hover:brightness-110',
    danger: 'bg-danger text-on-danger hover:brightness-110',
    dangerSoft: 'bg-danger-soft text-danger hover:brightness-95',
};

const SIZES = {
    md: 'min-h-11 sm:min-h-10 px-4 rounded-full',
    lg: 'min-h-12.5 px-5 rounded-2xl text-[17px]',
};

interface ButtonProps extends ComponentProps<'button'> {
    variant?: keyof typeof VARIANTS;
    size?: keyof typeof SIZES;
    icon?: IconName;
}

export function Button({ variant = 'soft', size = 'md', icon, className, children, ...props }: ButtonProps) {
    return (
        <button
            type="button"
            {...props}
            className={cn(
                'press inline-flex items-center justify-center gap-1.5 font-semibold whitespace-nowrap disabled:opacity-45 disabled:pointer-events-none',
                SIZES[size],
                VARIANTS[variant],
                className,
            )}
        >
            {icon && <Icon name={icon} size={20} />}
            {children}
        </button>
    );
}

interface IconButtonProps extends ComponentProps<'button'> {
    icon: IconName;
    /** Accessible name. */
    label: string;
}

/** Round button with only an icon. The invisible border makes it easy to tap. */
export function IconButton({ icon, label, className, ...props }: IconButtonProps) {
    return (
        <button
            type="button"
            aria-label={label}
            {...props}
            className={cn(
                'press relative size-10 shrink-0 grid place-items-center rounded-full bg-fill hover:bg-fill-strong after:absolute after:-inset-1 disabled:opacity-45 disabled:pointer-events-none',
                className,
            )}
        >
            <Icon name={icon} size={22} />
        </button>
    );
}

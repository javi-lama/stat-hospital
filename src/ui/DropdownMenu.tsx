import { useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { useEscape } from './useEscape';

interface TriggerProps {
    onClick: () => void;
    'aria-expanded': boolean;
}

interface DropdownMenuProps {
    /** Renders the button. Spread the given props on it. */
    trigger: (props: TriggerProps) => ReactNode;
    /** For menus with several choices, such as checkboxes. */
    keepOpenOnClick?: boolean;
    className?: string;
    panelClassName: string;
    children: ReactNode;
}

export function DropdownMenu({ trigger, keepOpenOnClick = false, className, panelClassName, children }: DropdownMenuProps) {
    const [isOpen, setIsOpen] = useState(false);
    const close = () => setIsOpen(false);
    useEscape(isOpen, close);

    return (
        <div className={cn('relative', className)}>
            {trigger({ onClick: () => setIsOpen(!isOpen), 'aria-expanded': isOpen })}
            {isOpen && (
                <>
                    <div className="fixed inset-0 z-40" onClick={close} />
                    <div
                        className={cn('bg-white shadow-lg border z-50', panelClassName)}
                        onClick={keepOpenOnClick ? undefined : close}
                    >
                        {children}
                    </div>
                </>
            )}
        </div>
    );
}

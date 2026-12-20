import { useState, type MouseEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from './Icon';
import type { IconName } from './iconNames';
import { Sheet } from './Sheet';
import { useCloseSheet } from './useCloseSheet';

interface TriggerProps {
    onClick: (event: MouseEvent<HTMLElement>) => void;
    'aria-expanded': boolean;
    'aria-haspopup': 'dialog';
}

interface DropdownMenuProps {
    /** Read aloud when it opens. */
    label: string;
    /** Renders the button. Spread the given props on it. */
    trigger: (props: TriggerProps) => ReactNode;
    /** MenuItem elements. */
    children: ReactNode;
}

/** List of actions that opens from a button. */
export function DropdownMenu({ label, trigger, children }: DropdownMenuProps) {
    const [anchor, setAnchor] = useState<DOMRect | null>(null);

    return (
        <>
            {trigger({
                onClick: (event) => setAnchor(event.currentTarget.getBoundingClientRect()),
                'aria-expanded': anchor !== null,
                'aria-haspopup': 'dialog',
            })}
            {anchor && (
                <Sheet title={label} anchor={anchor} isMenu onClose={() => setAnchor(null)}>
                    {children}
                </Sheet>
            )}
        </>
    );
}

interface MenuItemProps {
    icon: IconName;
    onSelect: () => void;
    isDestructive?: boolean;
    isDisabled?: boolean;
    children: ReactNode;
}

export function MenuItem({ icon, onSelect, isDestructive = false, isDisabled = false, children }: MenuItemProps) {
    const close = useCloseSheet();

    return (
        <button
            type="button"
            disabled={isDisabled}
            onClick={() => {
                close();
                onSelect();
            }}
            className={cn(
                'flex w-full items-center gap-3 rounded-xl px-3 min-h-13.5 text-left text-[17px] font-medium hover:bg-fill active:bg-fill disabled:opacity-45 disabled:pointer-events-none sm:min-h-11 sm:text-[15px]',
                isDestructive && 'text-danger',
            )}
        >
            <Icon name={icon} size={22} className={isDestructive ? undefined : 'text-primary'} />
            {children}
        </button>
    );
}

import { useEffect, useEffectEvent } from 'react';

/** Calls back when Escape is pressed while active. */
export function useEscape(isActive: boolean, onEscape: () => void) {
    const handleEscape = useEffectEvent(onEscape);

    useEffect(() => {
        if (!isActive) return;
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') handleEscape();
        };
        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isActive]);
}

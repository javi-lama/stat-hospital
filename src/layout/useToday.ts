import { useSyncExternalStore } from 'react';
import { formatDateForDB } from '@/lib/dateUtils';

const CHECK_EVERY_MS = 30_000;

const subscribe = (onChange: () => void) => {
    const timer = setInterval(onChange, CHECK_EVERY_MS);
    document.addEventListener('visibilitychange', onChange);
    return () => {
        clearInterval(timer);
        document.removeEventListener('visibilitychange', onChange);
    };
};

/** Current calendar day, YYYY-MM-DD. Changes at midnight on screens left open. */
export const useToday = (): string => useSyncExternalStore(subscribe, () => formatDateForDB(new Date()));

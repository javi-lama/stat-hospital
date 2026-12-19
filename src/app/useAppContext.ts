import { createContext, useContext } from 'react';
import type { Session } from '@/services/auth';
import type { Ward } from '@/types/domain';

interface AppContextValue {
    /** undefined while the stored session is being read. */
    session: Session | null | undefined;
    activeWard: Ward | null;
    /** Last wards used on this device, for quick access. */
    recentWards: Ward[];
    setWard: (ward: Ward) => void;
    clearActiveWard: () => void;
}

export const AppContext = createContext<AppContextValue | undefined>(undefined);

export const useAppContext = (): AppContextValue => {
    const context = useContext(AppContext);
    if (!context) throw new Error('useAppContext must be used within an AppProvider');
    return context;
};

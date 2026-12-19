import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { onSessionChange, type Session } from '@/services/auth';
import { AppContext } from './useAppContext';
import { NO_WARD, readWards, reconcileWardUser, saveWards, selectWard } from './wardStorage';

/** Who is signed in and which ward they are working in. */
export function AppProvider({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<Session | null | undefined>(undefined);
    const [wards, setWards] = useState(readWards);

    useEffect(() => onSessionChange((next, hasSignedOut) => {
        setSession(next);
        if (hasSignedOut) setWards(NO_WARD); // shared computers: the next user starts clean
        else if (next) setWards((prev) => reconcileWardUser(prev, next.user.id));
    }), []);

    useEffect(() => saveWards(wards), [wards]);

    const value = useMemo(() => ({
        session,
        activeWard: wards.active,
        recentWards: wards.recent,
        setWard: (ward: Parameters<typeof selectWard>[1]) => setWards((prev) => selectWard(prev, ward)),
        clearActiveWard: () => setWards((prev) => ({ ...prev, active: null })),
    }), [session, wards]);

    return <AppContext value={value}>{children}</AppContext>;
}

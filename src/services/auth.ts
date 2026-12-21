import { isAuthApiError, type Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type { Session };

export interface SignOutResult {
    wasOffline: boolean;
}

type SessionListener = (session: Session | null, hasSignedOut: boolean) => void;
const sessionListeners = new Set<SessionListener>();

const wipeLocalAuthStorage = (): void => {
    try {
        const keys: string[] = [];
        for (let i = 0; i < localStorage.length; i += 1) {
            const key = localStorage.key(i);
            if (key?.startsWith('sb-')) keys.push(key);
        }
        for (const key of keys) localStorage.removeItem(key);
    } catch {
        // Blocked storage (private browsing / quota): nothing persisted to clear.
    }
};

export const isInvalidCredentials = (error: unknown): boolean =>
    isAuthApiError(error) && error.code === 'invalid_credentials';

/**
 * Calls back with the stored session right away, then on every sign-in, sign-out and token refresh.
 * Without a session, hasSignedOut tells a real sign-out from an expired token that cannot be renewed offline.
 */
export const onSessionChange = (callback: SessionListener): (() => void) => {
    sessionListeners.add(callback);
    const { data } = supabase.auth.onAuthStateChange((event, session) => callback(session, event === 'SIGNED_OUT'));
    return () => {
        sessionListeners.delete(callback);
        data.subscription.unsubscribe();
    };
};

export const signIn = async (email: string, password: string): Promise<void> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
};

/**
 * Signs out on this device only (preserving the user's phone session).
 * When offline, Supabase's signOut fails before clearing storage, so we wipe local tokens and Realtime channels directly.
 */
export const signOut = async (): Promise<SignOutResult> => {
    let error: unknown = null;
    try {
        const result = await supabase.auth.signOut({ scope: 'local' });
        error = result.error;
    } catch (caught) {
        error = caught;
    }
    if (!error) return { wasOffline: false };

    console.error('[sign-out] remote revoke failed, clearing local session:', error);
    void supabase.auth.stopAutoRefresh();
    void supabase.removeAllChannels();
    wipeLocalAuthStorage();
    for (const listener of [...sessionListeners]) listener(null, true);
    return { wasOffline: true };
};

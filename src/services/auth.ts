import { isAuthApiError, type Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type { Session };

export const isInvalidCredentials = (error: unknown): boolean =>
    isAuthApiError(error) && error.code === 'invalid_credentials';

/**
 * Calls back with the stored session right away, then on every sign-in, sign-out and token refresh.
 * Without a session, hasSignedOut tells a real sign-out from an expired token that cannot be renewed offline.
 */
export const onSessionChange = (callback: (session: Session | null, hasSignedOut: boolean) => void): (() => void) => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => callback(session, event === 'SIGNED_OUT'));
    return () => data.subscription.unsubscribe();
};

export const signIn = async (email: string, password: string): Promise<void> => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
};

/** Throws when offline, because the session then stays open on this device. */
export const signOut = async (): Promise<void> => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
};

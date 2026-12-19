import { isAuthApiError, type Session } from '@supabase/supabase-js';
import { supabase } from './supabase';

export type { Session };

export const isInvalidCredentials = (error: unknown): boolean =>
    isAuthApiError(error) && error.code === 'invalid_credentials';

/** Calls back with the stored session right away, then on every sign-in, sign-out and token refresh. */
export const onSessionChange = (callback: (session: Session | null) => void): (() => void) => {
    const { data } = supabase.auth.onAuthStateChange((_event, session) => callback(session));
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

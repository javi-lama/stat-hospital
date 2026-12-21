import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onSessionChange, signOut } from './auth';

const mocks = vi.hoisted(() => ({
    signOut: vi.fn(),
    stopAutoRefresh: vi.fn(),
    removeAllChannels: vi.fn(),
    onAuthStateChange: vi.fn(() => ({ data: { subscription: { unsubscribe: vi.fn() } } })),
}));

vi.mock('./supabase', () => ({
    supabase: {
        auth: {
            signOut: mocks.signOut,
            stopAutoRefresh: mocks.stopAutoRefresh,
            onAuthStateChange: mocks.onAuthStateChange,
            signInWithPassword: vi.fn(),
        },
        removeAllChannels: mocks.removeAllChannels,
    },
}));

const makeStorage = () => {
    const store = new Map<string, string>();
    return {
        get length() {
            return store.size;
        },
        key: (index: number) => [...store.keys()][index] ?? null,
        getItem: (key: string) => store.get(key) ?? null,
        setItem: (key: string, value: string) => {
            store.set(key, value);
        },
        removeItem: (key: string) => {
            store.delete(key);
        },
        clear: () => {
            store.clear();
        },
    };
};

describe('auth.signOut (local scope + offline shared-computer safety)', () => {
    const originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

    beforeEach(() => {
        vi.clearAllMocks();
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        Object.defineProperty(globalThis, 'localStorage', { value: makeStorage(), configurable: true });
    });

    afterEach(() => {
        if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
    });

    it('uses scope: local when online and reports wasOffline: false', async () => {
        mocks.signOut.mockResolvedValueOnce({ error: null });
        const result = await signOut();
        expect(mocks.signOut).toHaveBeenCalledWith({ scope: 'local' });
        expect(result).toEqual({ wasOffline: false });
        expect(mocks.stopAutoRefresh).not.toHaveBeenCalled();
    });

    it('clears sb-* storage, stops refresh, drops Realtime channels, and notifies listeners when offline', async () => {
        localStorage.setItem('sb-qnbhhlpchywnsdywwejm-auth-token', '{"access_token":"secret"}');
        localStorage.setItem('sb-qnbhhlpchywnsdywwejm-auth-token-user', '{"id":"u1"}');
        localStorage.setItem('unrelated_key', 'keep-me');

        const events: Array<{ session: unknown; hasSignedOut: boolean }> = [];
        const unsub = onSessionChange((session, hasSignedOut) => events.push({ session, hasSignedOut }));

        mocks.signOut.mockResolvedValueOnce({ error: new Error('Failed to fetch') });
        const result = await signOut();

        expect(result).toEqual({ wasOffline: true });
        expect(mocks.stopAutoRefresh).toHaveBeenCalledTimes(1);
        expect(mocks.removeAllChannels).toHaveBeenCalledTimes(1);
        expect(localStorage.getItem('sb-qnbhhlpchywnsdywwejm-auth-token')).toBeNull();
        expect(localStorage.getItem('sb-qnbhhlpchywnsdywwejm-auth-token-user')).toBeNull();
        expect(localStorage.getItem('unrelated_key')).toBe('keep-me');
        expect(events).toEqual([{ session: null, hasSignedOut: true }]);

        unsub();
    });
});

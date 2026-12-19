import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { isWard, NO_WARD, readWards, reconcileWardUser, saveWards, selectWard } from './wardStorage';

const makeStorage = (shouldThrowOnWrite = false): Storage => {
    const store = new Map<string, string>();
    return {
        get length() {
            return store.size;
        },
        clear: () => store.clear(),
        getItem: (key) => store.get(key) ?? null,
        key: (index) => [...store.keys()][index] ?? null,
        removeItem: (key) => {
            if (shouldThrowOnWrite) throw new DOMException('Blocked', 'SecurityError');
            store.delete(key);
        },
        setItem: (key, value) => {
            if (shouldThrowOnWrite) throw new DOMException('Quota full', 'QuotaExceededError');
            store.set(key, value);
        },
    };
};

const MED = { id: 'w-med', name: 'Medicina Interna' };
const CIR = { id: 'w-cir', name: 'Cirugía General' };
const UCI = { id: 'w-uci', name: 'UCI' };
const PED = { id: 'w-ped', name: 'Pediatría' };

describe('wardStorage', () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

    beforeEach(() => {
        Object.defineProperty(globalThis, 'localStorage', { value: makeStorage(), configurable: true });
    });

    afterEach(() => {
        if (originalDescriptor) Object.defineProperty(globalThis, 'localStorage', originalDescriptor);
    });

    it('rejects malformed or blank ward objects instead of trusting corrupted JSON', () => {
        expect(isWard(null)).toBe(false);
        expect(isWard({ id: 123, name: 'UCI' })).toBe(false);
        expect(isWard({ id: 'w1', name: null })).toBe(false);
        expect(isWard({ id: '', name: 'UCI' })).toBe(false);
        expect(isWard({ id: 'w1', name: '   ' })).toBe(false);
        expect(isWard(MED)).toBe(true);

        localStorage.setItem('stat_recent_wards', JSON.stringify([MED, { id: 9, name: null }, { id: '', name: 'X' }]));
        localStorage.setItem('stat_active_ward_id', 'ghost-ward');
        expect(readWards()).toEqual({ active: null, recent: [MED], userId: null });

        localStorage.setItem('stat_recent_wards', '{corrupt-json');
        expect(readWards()).toEqual(NO_WARD);
    });

    it('never throws when localStorage is blocked in private browsing or quota-exhausted', () => {
        Object.defineProperty(globalThis, 'localStorage', { value: makeStorage(true), configurable: true });
        expect(() => saveWards({ active: MED, recent: [MED], userId: 'u1' })).not.toThrow();
        expect(() => saveWards(NO_WARD)).not.toThrow();
    });

    it('caps recent wards at 3, moves re-selected wards to the front, and persists userId', () => {
        let state = reconcileWardUser(NO_WARD, 'doc-a');
        for (const ward of [MED, CIR, UCI, PED, CIR]) state = selectWard(state, ward);
        saveWards(state);

        expect(readWards()).toEqual({
            active: CIR,
            recent: [CIR, PED, UCI],
            userId: 'doc-a',
        });
    });

    it('keeps a doctor’s ward across offline expired tokens, but wipes it if another doctor signs in', () => {
        const docAState = selectWard(reconcileWardUser(NO_WARD, 'doc-a'), UCI);

        // Same doctor returns after token refresh: exact same reference, ward preserved.
        expect(reconcileWardUser(docAState, 'doc-a')).toBe(docAState);

        // Legacy storage without userId adopts the signed-in user without dropping their ward.
        expect(reconcileWardUser({ active: MED, recent: [MED], userId: null }, 'doc-a'))
            .toEqual({ active: MED, recent: [MED], userId: 'doc-a' });

        // Shared nursing PC: doc-a's token expired and doc-b signs in -> clean slate at WardLobby.
        expect(reconcileWardUser(docAState, 'doc-b')).toEqual({
            active: null,
            recent: [],
            userId: 'doc-b',
        });
    });
});

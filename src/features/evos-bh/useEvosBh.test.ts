import { describe, expect, it } from 'vitest';
import { patchTracking } from './useEvosBh';

describe('patchTracking', () => {
    it('rolls back one field without touching the others', () => {
        let tracking = patchTracking(new Map(), 'p1', { assignedMd: 'Dra. A' }); // optimistic
        tracking = patchTracking(tracking, 'p1', { bhDone: true }); // another field, meanwhile
        tracking = patchTracking(tracking, 'p1', { assignedMd: null }); // the first one failed
        expect(tracking.get('p1')).toEqual({ evosDone: false, bhDone: true, assignedMd: null });
    });

    it('returns the same map for an echo of what is on screen', () => {
        const tracking = patchTracking(new Map(), 'p1', { bhDone: true });
        expect(patchTracking(tracking, 'p1', { bhDone: true, evosDone: false })).toBe(tracking);
    });
});

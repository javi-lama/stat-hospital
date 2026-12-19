import { describe, expect, it } from 'vitest';
import { makeTask } from '@/test/factories';
import { mapTaskRow, selectCarryOver } from './tasks';

describe('selectCarryOver', () => {
    const pending = (id: string, description: string, extra = {}) => makeTask({ id, description, ...extra });

    it('skips only the tasks that are already there, not the whole import', () => {
        const yesterday = [pending('a', 'Hemograma'), pending('b', 'TEM'), pending('c', 'Eco')];
        expect(selectCarryOver(yesterday, [pending('x', 'TEM')]).map((t) => t.id)).toEqual(['a', 'c']);
    });

    it('leaves completed tasks behind', () => {
        expect(selectCarryOver([pending('a', 'Hemograma', { isCompleted: true })], [])).toEqual([]);
    });

    it('treats the same text in another bed or category as a different task', () => {
        const today = [pending('x', 'Control', { patientId: 'p2' }), pending('y', 'Control', { type: 'imaging' })];
        expect(selectCarryOver([pending('a', 'Control')], today)).toHaveLength(1);
    });
});

describe('mapTaskRow', () => {
    it('reads nulls from old rows', () => {
        expect(mapTaskRow({
            id: 't1', patient_id: 'p1', description: ' Dieta ', type: 'admin', is_completed: null,
            steps: null, due_date: '2026-12-19', created_at: '2026-12-19T10:00:00Z', deleted_at: null,
        })).toEqual(makeTask({ description: 'Dieta', type: 'admin' }));
    });
});

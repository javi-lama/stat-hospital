import { describe, expect, it } from 'vitest';
import { makeTask } from '@/test/factories';
import { calculateTaskProgress } from './progressUtils';

const withSteps = (done: number, total: number) =>
    makeTask({ steps: Array.from({ length: total }, (_, i) => ({ label: 'Hecho', value: i < done })) });

describe('calculateTaskProgress', () => {
    it('counts steps, not tasks', () => {
        expect(calculateTaskProgress([withSteps(1, 3), withSteps(1, 1)]))
            .toMatchObject({ percentage: 50, completedSteps: 2, totalSteps: 4 });
    });

    it('is 0% without tasks', () => {
        expect(calculateTaskProgress([])).toMatchObject({ percentage: 0, totalSteps: 0 });
    });

    it.each([
        [20, 'text-red-500'], [21, 'text-orange-500'], [40, 'text-orange-500'], [41, 'text-yellow-500'],
        [60, 'text-yellow-500'], [61, 'text-lime-500'], [80, 'text-lime-500'], [81, 'text-green-500'], [100, 'text-green-500'],
    ])('%i%% uses %s', (done, textClass) => {
        expect(calculateTaskProgress([withSteps(done, 100)]).textClass).toBe(textClass);
    });
});

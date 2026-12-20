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
});

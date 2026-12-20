import { describe, expect, it } from 'vitest';
import { createVelocityTracker, projectMomentum, rubberBand, stepSpring } from './spring';

const run = (seconds: number, frame: number, bounce = 0, velocity = 0) => {
    let state = { value: 100, velocity };
    let lowest = state.value;
    for (let t = 0; t < seconds; t += frame) {
        state = stepSpring(state, 0, frame, { response: 0.36, bounce });
        lowest = Math.min(lowest, state.value);
    }
    return { ...state, lowest };
};

describe('stepSpring', () => {
    it('settles on the target without overshoot by default', () => {
        const { value, lowest } = run(1, 1 / 60);
        expect(Math.abs(value)).toBeLessThan(0.1);
        expect(lowest).toBeGreaterThan(-0.1);
    });

    it('overshoots only when asked to bounce', () => {
        expect(run(1, 1 / 60, 0.3).lowest).toBeLessThan(-0.1);
    });

    it('stays stable and on course when frames are very slow', () => {
        const smooth = run(0.3, 1 / 60).value;
        const slow = run(0.3, 0.3).value;
        expect(Math.abs(slow - smooth)).toBeLessThan(5);
    });

    it('starts from the speed of the finger', () => {
        const still = stepSpring({ value: 100, velocity: 0 }, 0, 0.016).value;
        const thrown = stepSpring({ value: 100, velocity: -1500 }, 0, 0.016).value;
        expect(thrown).toBeLessThan(still);
    });
});

describe('projectMomentum', () => {
    it('travels further the faster the release, in the same direction', () => {
        expect(projectMomentum(0)).toBe(0);
        expect(projectMomentum(1000)).toBeCloseTo(249);
        expect(projectMomentum(-1000)).toBeCloseTo(-249);
    });
});

describe('rubberBand', () => {
    it('follows less and less, and never passes the dimension', () => {
        const first = rubberBand(100, 300);
        const second = rubberBand(200, 300) - first;
        expect(first).toBeLessThan(100);
        expect(second).toBeLessThan(first);
        expect(rubberBand(100_000, 300)).toBeLessThan(300);
        expect(rubberBand(0, 300)).toBe(0);
    });
});

describe('createVelocityTracker', () => {
    it('measures the last movement', () => {
        const tracker = createVelocityTracker();
        tracker.add(0, 0);
        tracker.add(50, 50);
        expect(tracker.velocityAt(60)).toBe(1000);
    });

    it('is zero for a tap, and for a finger that stopped before lifting', () => {
        const tracker = createVelocityTracker();
        expect(tracker.velocityAt(0)).toBe(0);
        tracker.add(0, 0);
        expect(tracker.velocityAt(1)).toBe(0);
        tracker.add(50, 50);
        expect(tracker.velocityAt(500)).toBe(0);
    });
});

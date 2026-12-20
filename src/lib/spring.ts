// Motion for things a finger can grab. Everything else animates with CSS.

interface SpringState {
    value: number;
    /** Units per second. */
    velocity: number;
}

interface SpringShape {
    /** Seconds to get close to the target. */
    response?: number;
    /** 0 settles without overshoot. Use more only after a flick. */
    bounce?: number;
}

const MAX_STEP_S = 0.008;

/** Advances a spring. Long frames are split, so a slow computer lands on the same place. */
export const stepSpring = (
    { value, velocity }: SpringState,
    target: number,
    seconds: number,
    { response = 0.36, bounce = 0 }: SpringShape = {},
): SpringState => {
    const frequency = (2 * Math.PI) / response;
    const steps = Math.max(1, Math.ceil(seconds / MAX_STEP_S));
    const dt = seconds / steps;
    for (let i = 0; i < steps; i++) {
        velocity += (-frequency * frequency * (value - target) - 2 * (1 - bounce) * frequency * velocity) * dt;
        value += velocity * dt;
    }
    return { value, velocity };
};

/** Extra distance a release at this speed would still travel. */
export const projectMomentum = (velocity: number): number => (velocity / 1000) * (0.996 / (1 - 0.996));

/** Distance shown for a pull past a limit: the further the pull, the less it follows. */
export const rubberBand = (pull: number, dimension: number): number =>
    (pull * dimension * 0.55) / (dimension + 0.55 * Math.abs(pull));

const SAMPLES = 6;
/** A finger that rests this long before lifting throws nothing. */
const STALE_MS = 80;

/** Speed of a finger, from its last few positions. */
export const createVelocityTracker = () => {
    const samples: { time: number; position: number }[] = [];
    return {
        add: (position: number, time: number) => {
            samples.push({ time, position });
            if (samples.length > SAMPLES) samples.shift();
        },
        /** Units per second. */
        velocityAt: (now: number): number => {
            const first = samples[0];
            const last = samples.at(-1);
            if (!first || !last || now - last.time > STALE_MS || last.time - first.time < 4) return 0;
            return ((last.position - first.position) / (last.time - first.time)) * 1000;
        },
    };
};

export const prefersReducedMotion = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface SpringOptions extends SpringShape {
    from: number;
    to: number;
    velocity?: number;
    onUpdate: (value: number) => void;
    onRest?: () => void;
}

/** Runs a spring until it rests. The returned function stops it where it is. */
export const animateSpring = ({ from, to, velocity = 0, onUpdate, onRest, ...shape }: SpringOptions): (() => void) => {
    if (prefersReducedMotion()) {
        onUpdate(to);
        onRest?.();
        return () => undefined;
    }
    let state: SpringState = { value: from, velocity };
    let last = performance.now();
    let frame = 0;
    const tick = (now: number) => {
        state = stepSpring(state, to, Math.min(Math.max(now - last, 0) / 1000, 0.5), shape);
        last = now;
        if (Math.abs(state.value - to) < 0.4 && Math.abs(state.velocity) < 8) {
            onUpdate(to);
            onRest?.();
            return;
        }
        onUpdate(state.value);
        frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
};

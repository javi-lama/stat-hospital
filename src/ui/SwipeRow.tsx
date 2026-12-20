import { useEffect, useEffectEvent, useRef, useState, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import { animateSpring, createVelocityTracker, projectMomentum, rubberBand } from '@/lib/spring';

const ACTIONS_WIDTH = 148;
/** Movement needed to tell a swipe from a tap or a scroll. */
const INTENT_PX = 10;

interface SwipeRowProps {
    /** Two buttons behind the right edge. Offer the same actions elsewhere: not everyone can swipe. */
    actions: ReactNode;
    children: ReactNode;
}

/**
 * Row that slides to the left, by touch, to show its actions.
 * It moves directly in the DOM: rendering on every move would drop frames.
 */
export function SwipeRow({ actions, children }: SwipeRowProps) {
    const [isOpen, setIsOpen] = useState(false);
    const rowRef = useRef<HTMLDivElement>(null);
    const frontRef = useRef<HTMLDivElement>(null);
    const actionsRef = useRef<HTMLDivElement>(null);
    const offset = useRef(0);
    const stopSpring = useRef<() => void>(() => undefined);
    const hasSwiped = useRef(false);

    const moveTo = (x: number) => {
        offset.current = x;
        if (frontRef.current) frontRef.current.style.transform = x === 0 ? '' : `translateX(${x}px)`;
        if (actionsRef.current) actionsRef.current.style.visibility = x < 0 ? 'visible' : 'hidden';
    };

    const settle = (to: number, velocity = 0) => {
        setIsOpen(to !== 0);
        stopSpring.current();
        stopSpring.current = animateSpring({
            from: offset.current,
            to,
            velocity,
            bounce: Math.abs(velocity) > 300 ? 0.15 : 0,
            onUpdate: moveTo,
        });
    };

    const closeFromOutside = useEffectEvent((event: globalThis.PointerEvent) => {
        if (!rowRef.current?.contains(event.target as Node)) settle(0);
    });
    useEffect(() => {
        if (!isOpen) return;
        const handlePointerDown = (event: globalThis.PointerEvent) => closeFromOutside(event);
        document.addEventListener('pointerdown', handlePointerDown);
        return () => document.removeEventListener('pointerdown', handlePointerDown);
    }, [isOpen]);
    useEffect(() => () => stopSpring.current(), []);

    const startSwipe = (event: PointerEvent<HTMLDivElement>) => {
        hasSwiped.current = false;
        if (event.pointerType !== 'touch') return;
        const front = event.currentTarget;
        const { clientX: startX, clientY: startY, pointerId } = event;
        const startOffset = offset.current;
        const tracker = createVelocityTracker();

        const move = (next: globalThis.PointerEvent) => {
            const dx = next.clientX - startX;
            if (!hasSwiped.current) {
                if (Math.abs(next.clientY - startY) > INTENT_PX) {
                    stop();
                    return;
                }
                if (Math.abs(dx) < INTENT_PX) return;
                hasSwiped.current = true;
                stopSpring.current();
                front.setPointerCapture(pointerId);
            }
            tracker.add(next.clientX, next.timeStamp);
            const x = startOffset + dx;
            if (x > 0) moveTo(rubberBand(x, ACTIONS_WIDTH) / 2);
            else if (x < -ACTIONS_WIDTH) moveTo(-ACTIONS_WIDTH - rubberBand(-ACTIONS_WIDTH - x, ACTIONS_WIDTH));
            else moveTo(x);
        };
        const end = (last: globalThis.PointerEvent) => {
            stop();
            if (!hasSwiped.current) return;
            const velocity = tracker.velocityAt(last.timeStamp);
            settle(offset.current + projectMomentum(velocity) < -ACTIONS_WIDTH / 2 ? -ACTIONS_WIDTH : 0, velocity);
        };
        const stop = () => {
            front.removeEventListener('pointermove', move);
            front.removeEventListener('pointerup', end);
            front.removeEventListener('pointercancel', end);
        };
        front.addEventListener('pointermove', move);
        front.addEventListener('pointerup', end);
        front.addEventListener('pointercancel', end);
    };

    /** A swipe is not a tap, and a tap on an open row only closes it. */
    const filterClick = (event: MouseEvent) => {
        if (!hasSwiped.current && !isOpen) return;
        event.stopPropagation();
        event.preventDefault();
        if (!hasSwiped.current) settle(0);
        hasSwiped.current = false;
    };

    return (
        <div ref={rowRef} className="relative overflow-hidden">
            <div
                ref={actionsRef}
                inert={!isOpen}
                onClick={() => settle(0)}
                style={{ width: ACTIONS_WIDTH, visibility: 'hidden' }}
                className="absolute inset-y-0 right-0 grid grid-cols-2"
            >
                {actions}
            </div>
            <div ref={frontRef} onPointerDown={startSwipe} onClickCapture={filterClick} className="relative touch-pan-y bg-card">
                {children}
            </div>
        </div>
    );
}

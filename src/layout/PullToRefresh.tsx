import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react';
import { Icon } from '@/ui/Icon';

const MAX_DISTANCE = 140;
const THRESHOLD = 90;
const FRICTION = 0.35;
/** A pause this long ends a trackpad swipe. */
const WHEEL_END_MS = 100;
const MIN_SPIN_MS = 500;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Scroll area that refreshes when pulled down from the very top, by touch or trackpad.
 * It moves the indicator directly in the DOM: rendering on every move would drop frames.
 */
export function PullToRefresh({ onRefresh, children }: { onRefresh: () => Promise<void>; children: ReactNode }) {
    const scrollerRef = useRef<HTMLElement>(null);
    const indicatorRef = useRef<HTMLDivElement>(null);
    const iconRef = useRef<HTMLSpanElement>(null);
    const refresh = useEffectEvent(onRefresh);

    useEffect(() => {
        const scroller = scrollerRef.current;
        const indicator = indicatorRef.current;
        const icon = iconRef.current;
        if (!scroller || !indicator || !icon) return;

        let distance = 0;
        let isRefreshing = false;

        const moveTo = (next: number, isSettling: boolean) => {
            distance = Math.min(next, MAX_DISTANCE);
            indicator.style.transition = isSettling ? 'transform 0.3s ease-out, opacity 0.3s ease-out' : 'opacity 0.1s';
            indicator.style.transform = `translateY(${distance}px)`;
            indicator.style.opacity = distance > 10 ? '1' : '0';
            indicator.dataset.armed = String(distance >= THRESHOLD);
            icon.style.transform = `rotate(${distance * 4}deg)`;
        };

        const release = async () => {
            if (distance < THRESHOLD) {
                if (distance > 0) moveTo(0, true);
                return;
            }
            isRefreshing = true;
            moveTo(THRESHOLD, true);
            icon.classList.add('animate-spin');
            try {
                await Promise.all([refresh(), wait(MIN_SPIN_MS)]);
            } finally {
                icon.classList.remove('animate-spin');
                moveTo(0, true);
                isRefreshing = false;
            }
        };

        // Touch
        let startY: number | null = null;
        const handleTouchStart = (event: TouchEvent) => {
            const touch = event.touches[0];
            startY = touch && scroller.scrollTop <= 0 && !isRefreshing ? touch.clientY : null;
        };
        const handleTouchMove = (event: TouchEvent) => {
            const touch = event.touches[0];
            if (startY === null || !touch) return;
            const pulled = touch.clientY - startY;
            if (pulled > 0 && scroller.scrollTop <= 0) {
                if (event.cancelable) event.preventDefault();
                moveTo(pulled * FRICTION, false);
            } else if (distance > 0) {
                moveTo(0, false);
            }
        };
        const handleTouchEnd = () => {
            if (startY === null) return;
            startY = null;
            void release();
        };

        // Trackpad: only vertical swipes that begin at the top count, never pinch-zoom or momentum.
        let wheelTimer: ReturnType<typeof setTimeout> | undefined;
        let hasStartedAtTop = false;
        const handleWheel = (event: WheelEvent) => {
            if (isRefreshing || event.ctrlKey || event.metaKey) return;
            if (distance === 0 && Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
            if (wheelTimer === undefined) hasStartedAtTop = scroller.scrollTop <= 0;
            clearTimeout(wheelTimer);
            wheelTimer = setTimeout(() => {
                wheelTimer = undefined;
                if (distance > 0) void release();
            }, WHEEL_END_MS);

            if (hasStartedAtTop && scroller.scrollTop <= 0 && event.deltaY < 0) {
                if (event.cancelable) event.preventDefault();
                moveTo(distance - event.deltaY * FRICTION, false);
            } else if (distance > 0) {
                moveTo(0, false);
            }
        };

        scroller.addEventListener('touchstart', handleTouchStart, { passive: true });
        scroller.addEventListener('touchmove', handleTouchMove, { passive: false });
        scroller.addEventListener('touchend', handleTouchEnd);
        scroller.addEventListener('touchcancel', handleTouchEnd);
        scroller.addEventListener('wheel', handleWheel, { passive: false });
        return () => {
            clearTimeout(wheelTimer);
            scroller.removeEventListener('touchstart', handleTouchStart);
            scroller.removeEventListener('touchmove', handleTouchMove);
            scroller.removeEventListener('touchend', handleTouchEnd);
            scroller.removeEventListener('touchcancel', handleTouchEnd);
            scroller.removeEventListener('wheel', handleWheel);
        };
    }, []);

    return (
        <>
            <div
                ref={indicatorRef}
                className="group/pull absolute inset-x-0 -top-[50px] flex justify-center z-30 pointer-events-none opacity-0"
            >
                <div className="flex items-center justify-center size-10 rounded-full bg-white shadow-[0_4px_12px_rgba(0,0,0,0.08)] border border-slate-200 text-slate-400 group-data-[armed=true]/pull:border-primary group-data-[armed=true]/pull:text-primary">
                    <Icon ref={iconRef} name="sync" />
                </div>
            </div>
            <main ref={scrollerRef} className="flex-1 overflow-y-auto p-4 lg:p-6">{children}</main>
        </>
    );
}

import { useEffect, useEffectEvent, useRef, type ReactNode } from 'react';
import { rubberBand } from '@/lib/spring';
import { Icon } from '@/ui/Icon';

/** Limit that the indicator approaches but never reaches. */
const MAX_DISTANCE = 300;
const THRESHOLD = 90;
/** Trackpads report far more movement than a finger. */
const WHEEL_FRICTION = 0.7;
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
            distance = next;
            indicator.style.transition = isSettling
                ? 'transform 0.3s var(--ease-out), opacity 0.3s var(--ease-out)'
                : 'opacity 0.1s';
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
            const pull = touch.clientY - startY;
            if (pull > 0 && scroller.scrollTop <= 0) {
                if (event.cancelable) event.preventDefault();
                moveTo(rubberBand(pull, MAX_DISTANCE), false);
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
        let wheelPull = 0;
        const handleWheel = (event: WheelEvent) => {
            if (isRefreshing || event.ctrlKey || event.metaKey) return;
            if (distance === 0 && Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
            if (wheelTimer === undefined) {
                hasStartedAtTop = scroller.scrollTop <= 0;
                wheelPull = 0;
            }
            clearTimeout(wheelTimer);
            wheelTimer = setTimeout(() => {
                wheelTimer = undefined;
                if (distance > 0) void release();
            }, WHEEL_END_MS);

            if (hasStartedAtTop && scroller.scrollTop <= 0 && event.deltaY < 0) {
                if (event.cancelable) event.preventDefault();
                wheelPull -= event.deltaY * WHEEL_FRICTION;
                moveTo(rubberBand(wheelPull, MAX_DISTANCE), false);
            } else if (distance > 0) {
                wheelPull = 0;
                moveTo(0, false);
            }
        };

        // Lets the top bar show that there is content under it.
        const handleScroll = () => {
            scroller.dataset.scrolled = String(scroller.scrollTop > 4);
        };

        scroller.addEventListener('scroll', handleScroll, { passive: true });
        scroller.addEventListener('touchstart', handleTouchStart, { passive: true });
        scroller.addEventListener('touchmove', handleTouchMove, { passive: false });
        scroller.addEventListener('touchend', handleTouchEnd);
        scroller.addEventListener('touchcancel', handleTouchEnd);
        scroller.addEventListener('wheel', handleWheel, { passive: false });
        return () => {
            clearTimeout(wheelTimer);
            scroller.removeEventListener('scroll', handleScroll);
            scroller.removeEventListener('touchstart', handleTouchStart);
            scroller.removeEventListener('touchmove', handleTouchMove);
            scroller.removeEventListener('touchend', handleTouchEnd);
            scroller.removeEventListener('touchcancel', handleTouchEnd);
            scroller.removeEventListener('wheel', handleWheel);
        };
    }, []);

    return (
        <div className="relative h-full overflow-hidden">
            <div
                ref={indicatorRef}
                className="group/pull pointer-events-none absolute inset-x-0 top-[calc(var(--bar)-50px)] z-10 flex justify-center opacity-0"
            >
                <div className="grid size-10 place-items-center rounded-full bg-raised text-muted shadow-float transition-colors group-data-[armed=true]/pull:text-primary">
                    <Icon ref={iconRef} name="sync" size={22} />
                </div>
            </div>
            <main
                ref={scrollerRef}
                className="h-full overflow-y-auto overscroll-contain px-[max(1rem,env(safe-area-inset-left))] pt-(--bar) pb-28 scroll-pt-(--bar) sm:px-5 sm:pb-8"
            >
                {children}
            </main>
        </div>
    );
}

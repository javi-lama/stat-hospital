import { useEffect, useEffectEvent, useId, useRef, type PointerEvent, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { animateSpring, createVelocityTracker, projectMomentum, rubberBand } from '@/lib/spring';
import { IconButton } from './Button';
import { CloseSheetContext } from './useCloseSheet';
import { useIsPhone } from './useMediaQuery';

const GAP = 12;
/** Duration of --animate-panel-out. */
const PANEL_OUT_MS = 140;

interface SheetProps {
    title: string;
    subtitle?: string;
    /** Place of the control that opened it: on wide screens the panel grows from there. */
    anchor: DOMRect;
    /** A short list of actions: narrower, and its title is only read aloud. */
    isMenu?: boolean;
    /** Called once it has left the screen. Stop rendering it then. */
    onClose: () => void;
    /** Close it from inside with useCloseSheet. */
    children: ReactNode;
}

/**
 * Panel over the screen: a bottom sheet that follows the finger on phones, and from `sm` up a
 * panel next to the control that opened it. Render it only while it is open.
 *
 * It moves directly in the DOM: rendering on every move would drop frames.
 */
export function Sheet({ title, subtitle, anchor, isMenu = false, onClose, children }: SheetProps) {
    const titleId = useId();
    const isPhone = useIsPhone();
    const dialogRef = useRef<HTMLDialogElement>(null);
    const panelRef = useRef<HTMLDivElement>(null);
    const scrimRef = useRef<HTMLDivElement>(null);
    const offset = useRef(0);
    const stopSpring = useRef<() => void>(() => undefined);
    const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const isClosing = useRef(false);

    const moveTo = (y: number) => {
        const panel = panelRef.current;
        if (!panel || !scrimRef.current) return;
        offset.current = y;
        panel.style.transform = `translateY(${y}px)`;
        scrimRef.current.style.opacity = String(Math.min(1, Math.max(0, 1 - y / panel.offsetHeight)));
    };

    const close = (velocity = 0) => {
        if (isClosing.current) return;
        isClosing.current = true;
        stopSpring.current();
        if (isPhone && panelRef.current) {
            stopSpring.current = animateSpring({
                from: offset.current,
                to: panelRef.current.offsetHeight,
                velocity,
                response: 0.32,
                onUpdate: moveTo,
                onRest: onClose,
            });
            return;
        }
        dialogRef.current?.setAttribute('data-closing', '');
        closeTimer.current = setTimeout(onClose, PANEL_OUT_MS);
    };

    const open = useEffectEvent(() => {
        const panel = panelRef.current;
        dialogRef.current?.showModal();
        if (!panel) return;
        isClosing.current = false;
        if (isPhone) {
            panel.focus({ preventScroll: true }); // a field would bring up the keyboard
            moveTo(panel.offsetHeight);
            stopSpring.current = animateSpring({ from: panel.offsetHeight, to: 0, response: 0.38, onUpdate: moveTo });
            return;
        }
        const { offsetWidth: width, offsetHeight: height } = panel;
        const isOnTheRight = anchor.left > window.innerWidth / 2;
        const left = Math.max(GAP, Math.min(isOnTheRight ? anchor.right - width : anchor.left, window.innerWidth - width - GAP));
        const top = Math.max(GAP, Math.min(anchor.bottom + 8, window.innerHeight - height - GAP));
        panel.style.setProperty('--left', `${left}px`);
        panel.style.setProperty('--top', `${top}px`);
        panel.style.transformOrigin = `${anchor.left + anchor.width / 2 - left}px ${anchor.bottom - top}px`;
        (panel.querySelector<HTMLElement>('[data-autofocus]') ?? panel).focus({ preventScroll: true });
    });

    useEffect(() => {
        const dialog = dialogRef.current;
        open();
        return () => {
            stopSpring.current();
            clearTimeout(closeTimer.current);
            dialog?.close();
        };
    }, []);

    const startDrag = (event: PointerEvent<HTMLElement>) => {
        if (!isPhone || isClosing.current || (event.target as Element).closest('button')) return;
        const handle = event.currentTarget;
        const height = panelRef.current?.offsetHeight ?? 1;
        const grabbedAt = event.clientY - offset.current;
        const tracker = createVelocityTracker();
        stopSpring.current();
        handle.setPointerCapture(event.pointerId);
        tracker.add(event.clientY, event.timeStamp);

        const drag = (move: globalThis.PointerEvent) => {
            const y = move.clientY - grabbedAt;
            tracker.add(move.clientY, move.timeStamp);
            moveTo(y < 0 ? -rubberBand(-y, height) : y);
        };
        const release = (end: globalThis.PointerEvent) => {
            handle.removeEventListener('pointermove', drag);
            handle.removeEventListener('pointerup', release);
            handle.removeEventListener('pointercancel', release);
            const velocity = tracker.velocityAt(end.timeStamp);
            if (offset.current + projectMomentum(velocity) > height / 2) {
                close(velocity);
                return;
            }
            stopSpring.current = animateSpring({
                from: offset.current,
                to: 0,
                velocity,
                bounce: Math.abs(velocity) > 300 ? 0.2 : 0,
                onUpdate: moveTo,
            });
        };
        handle.addEventListener('pointermove', drag);
        handle.addEventListener('pointerup', release);
        handle.addEventListener('pointercancel', release);
    };

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            onCancel={(event) => {
                event.preventDefault();
                close();
            }}
            // Some browsers close on a second Escape without asking.
            onClose={(event) => !event.currentTarget.open && onClose()}
            // Clip, not hidden: focusing the panel must not scroll to what is below the screen.
            className="group/sheet fixed inset-0 m-0 size-full max-h-none max-w-none overflow-clip bg-transparent text-ink backdrop:bg-transparent"
        >
            <div ref={scrimRef} onClick={() => close()} className="absolute inset-0 bg-scrim sm:bg-transparent" />
            <div
                ref={panelRef}
                tabIndex={-1}
                className={cn(
                    'absolute flex flex-col bg-raised shadow-float outline-none',
                    'inset-x-0 bottom-0 max-h-[92dvh] rounded-t-[28px] after:absolute after:inset-x-0 after:top-full after:h-24 after:bg-raised motion-reduce:max-sm:animate-fade',
                    'sm:inset-x-auto sm:bottom-auto sm:left-(--left) sm:top-(--top) sm:max-h-[calc(100dvh-var(--top,0px)-12px)] sm:rounded-[22px] sm:after:hidden',
                    'sm:animate-panel sm:group-data-closing/sheet:animate-panel-out',
                    isMenu ? 'sm:w-70 sm:rounded-[18px]' : 'sm:w-98',
                )}
            >
                <header onPointerDown={startDrag} className="shrink-0 touch-none sm:touch-auto">
                    <div aria-hidden="true" className="grid h-6 place-items-center sm:hidden">
                        <span className="h-[5px] w-10 rounded-full bg-fill-strong" />
                    </div>
                    <div className={cn('flex items-center gap-3 px-5 pb-1.5 sm:pt-4.5', isMenu && 'sr-only')}>
                        <div className="min-w-0 flex-1">
                            <h2 id={titleId} className="text-[21px] leading-tight font-bold tracking-[-0.018em]">{title}</h2>
                            {subtitle && <p className="truncate text-muted">{subtitle}</p>}
                        </div>
                        {!isMenu && <IconButton icon="close" label="Cerrar" onClick={() => close()} />}
                    </div>
                </header>
                <div
                    className={cn(
                        'min-h-0 overflow-y-auto overscroll-contain pb-[max(1.25rem,env(safe-area-inset-bottom))]',
                        isMenu ? 'px-2.5 pt-1.5 sm:p-1.5' : 'px-5 pt-1.5',
                    )}
                >
                    <CloseSheetContext value={() => close()}>{children}</CloseSheetContext>
                </div>
            </div>
        </dialog>
    );
}

import { useEffect, useId, useRef } from 'react';
import { Button } from './Button';

/** Duration of --animate-panel-out. */
const CLOSE_MS = 140;

interface ConfirmDialogProps {
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => void;
    onClose: () => void;
}

/** Modal question for destructive actions. Render it only while the question is open. */
export function ConfirmDialog({ title, message, confirmLabel, onConfirm, onClose }: ConfirmDialogProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
    const titleId = useId();
    const messageId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;
        dialog?.showModal();
        return () => {
            clearTimeout(closeTimer.current);
            dialog?.close();
        };
    }, []);

    const cancel = () => {
        dialogRef.current?.setAttribute('data-closing', '');
        clearTimeout(closeTimer.current);
        closeTimer.current = setTimeout(onClose, CLOSE_MS);
    };

    return (
        <dialog
            ref={dialogRef}
            role="alertdialog"
            aria-labelledby={titleId}
            aria-describedby={messageId}
            onCancel={(event) => {
                event.preventDefault();
                cancel();
            }}
            // Some browsers close on a second Escape without asking.
            onClose={(event) => !event.currentTarget.open && onClose()}
            onClick={(event) => event.target === event.currentTarget && cancel()}
            className="m-auto w-[calc(100%-2rem)] max-w-84 rounded-3xl bg-raised text-ink shadow-float animate-panel data-closing:animate-panel-out backdrop:bg-scrim backdrop:animate-fade data-closing:backdrop:animate-fade-out"
        >
            <div className="p-5 text-center">
                <h2 id={titleId} className="text-lg leading-tight font-bold">{title}</h2>
                <p id={messageId} className="mt-1.5 text-muted wrap-anywhere">{message}</p>
                <div className="mt-5 grid grid-cols-2 gap-2.5">
                    <Button size="lg" autoFocus onClick={cancel}>Cancelar</Button>
                    <Button
                        size="lg"
                        variant="danger"
                        className="px-2"
                        onClick={() => {
                            onClose();
                            onConfirm();
                        }}
                    >
                        {confirmLabel}
                    </Button>
                </div>
            </div>
        </dialog>
    );
}

import { useEffect, useId, useRef } from 'react';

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
    const titleId = useId();

    useEffect(() => {
        const dialog = dialogRef.current;
        dialog?.showModal();
        return () => dialog?.close();
    }, []);

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            onCancel={onClose}
            onClick={(event) => event.target === event.currentTarget && onClose()}
            className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-xl bg-white text-text-main shadow-2xl backdrop:bg-black/50"
        >
            <div className="p-6">
                <h2 id={titleId} className="text-lg font-bold">{title}</h2>
                <p className="mt-2 text-sm text-slate-600">{message}</p>
                <div className="mt-6 flex justify-end gap-2">
                    <button
                        type="button"
                        autoFocus
                        onClick={onClose}
                        className="min-h-11 px-4 text-sm font-bold text-slate-600 rounded-lg hover:bg-slate-100 transition-colors"
                    >
                        Cancelar
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            onClose();
                            onConfirm();
                        }}
                        className="min-h-11 px-4 text-sm font-bold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </dialog>
    );
}

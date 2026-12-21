import { useRef, useState } from 'react';

interface InlineInputProps {
    value: string;
    /** Accessible name. */
    label: string;
    /** Called once, with the trimmed text, only when it changed. */
    onSave: (value: string) => void;
    /** Called when the field loses focus, saved or not. */
    onClose?: () => void;
    /** An empty text is discarded instead of saved. */
    isRequired?: boolean;
    autoFocus?: boolean;
    maxLength?: number;
    listId?: string;
    placeholder?: string;
    className?: string;
}

/**
 * Text field that saves on blur or Enter, and discards on Escape.
 * The draft exists only while typing, so live updates never overwrite it nor are hidden by it.
 */
export function InlineInput({ value, label, onSave, onClose, isRequired, autoFocus, maxLength, listId, placeholder, className }: InlineInputProps) {
    const [draft, setDraft] = useState<string | null>(null);
    const isCancelled = useRef(false);

    const handleBlur = () => {
        const text = draft?.trim();
        setDraft(null);
        onClose?.();
        if (!isCancelled.current && text !== undefined && text !== value && (text || !isRequired)) onSave(text);
        isCancelled.current = false;
    };

    return (
        <input
            type="text"
            aria-label={label}
            value={draft ?? value}
            autoFocus={autoFocus}
            maxLength={maxLength}
            list={listId}
            placeholder={placeholder}
            className={className}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={handleBlur}
            onKeyDown={(event) => {
                if (event.key === 'Escape') isCancelled.current = true;
                if (event.key === 'Escape' || event.key === 'Enter') event.currentTarget.blur();
            }}
        />
    );
}

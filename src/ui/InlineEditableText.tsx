import { useState } from 'react';
import { cn } from '@/lib/cn';
import { Icon } from './Icon';
import { InlineInput } from './InlineInput';

interface InlineEditableTextProps {
    value: string;
    label: string;
    onSave: (value: string) => void;
    isRequired?: boolean;
    /** Shows the field at all times, boxed, instead of after a click. */
    isAlwaysEditing: boolean;
    maxLength?: number;
    placeholder?: string;
    /** For the text and the field: size, weight and color. */
    className?: string;
}

/** Text that turns into a field when clicked. */
export function InlineEditableText({
    value, label, onSave, isRequired, isAlwaysEditing, maxLength, placeholder, className,
}: InlineEditableTextProps) {
    const [isEditing, setIsEditing] = useState(false);

    if (isAlwaysEditing || isEditing) {
        return (
            <InlineInput
                value={value}
                label={label}
                onSave={onSave}
                onClose={() => setIsEditing(false)}
                isRequired={isRequired}
                autoFocus={isEditing}
                maxLength={maxLength}
                placeholder={placeholder}
                className={cn(
                    'w-full rounded-[10px] bg-fill placeholder:text-muted',
                    isAlwaysEditing ? 'px-3 py-2' : '-mx-1.5 px-1.5',
                    className,
                )}
            />
        );
    }

    return (
        <button
            type="button"
            aria-label={`${label}: ${value || placeholder}. Editar`}
            onClick={() => setIsEditing(true)}
            className="group/editable flex max-w-full items-center gap-1.5 text-left"
        >
            <span className={cn('truncate', className)}>{value || placeholder}</span>
            <Icon
                name="edit"
                size={16}
                className="text-muted opacity-0 transition-opacity group-hover/editable:opacity-100 group-focus-visible/editable:opacity-100"
            />
        </button>
    );
}

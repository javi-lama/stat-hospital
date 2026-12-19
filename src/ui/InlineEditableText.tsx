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
    placeholder?: string;
    textClassName?: string;
    inputClassName?: string;
}

/** Text that turns into a field when clicked. */
export function InlineEditableText({
    value, label, onSave, isRequired, isAlwaysEditing, placeholder, textClassName, inputClassName,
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
                placeholder={placeholder}
                className={cn(
                    'font-bold text-text-main focus:outline-none transition-all',
                    isAlwaysEditing
                        ? 'bg-white border rounded px-2 py-1 border-primary/50 shadow-sm'
                        : 'bg-transparent border-b border-primary',
                    inputClassName,
                )}
            />
        );
    }

    return (
        <button
            type="button"
            aria-label={`${label}: ${value || placeholder}. Editar`}
            onClick={() => setIsEditing(true)}
            className="flex items-center gap-2 max-w-full text-left cursor-pointer group/editable"
        >
            <span className={cn('truncate', textClassName, !value && 'text-slate-400')}>{value || placeholder}</span>
            <Icon
                name="edit"
                size={16}
                className="text-secondary opacity-0 group-hover/editable:opacity-100 group-focus-visible/editable:opacity-100 transition-opacity"
            />
        </button>
    );
}

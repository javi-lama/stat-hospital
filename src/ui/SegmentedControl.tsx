import { useId } from 'react';
import { cn } from '@/lib/cn';

/** Sliding background of the selected segment. Its parent must be `relative` with `p-[3px]`. */
export function SegmentThumb({ index, count, className }: { index: number; count: number; className?: string }) {
    return (
        <span
            aria-hidden="true"
            style={{ width: `calc((100% - 6px) / ${count})`, transform: `translateX(${index * 100}%)` }}
            className={cn(
                'absolute inset-y-[3px] left-[3px] bg-raised shadow-sm transition-transform duration-250 ease-out motion-reduce:transition-none',
                className,
            )}
        />
    );
}

interface SegmentedControlProps<T extends string> {
    /** Accessible name. */
    label: string;
    options: readonly { value: T; label: string }[];
    value: T;
    onChange: (value: T) => void;
}

/** Choice between two or three options that are always in view. */
export function SegmentedControl<T extends string>({ label, options, value, onChange }: SegmentedControlProps<T>) {
    const name = useId();

    return (
        <div role="radiogroup" aria-label={label} className="relative grid grid-flow-col auto-cols-fr rounded-[13px] bg-fill p-[3px]">
            <SegmentThumb
                index={options.findIndex((option) => option.value === value)}
                count={options.length}
                className="rounded-[10px]"
            />
            {options.map((option) => (
                <label key={option.value} className="relative cursor-pointer">
                    <input
                        type="radio"
                        name={name}
                        checked={option.value === value}
                        onChange={() => onChange(option.value)}
                        className="peer sr-only"
                    />
                    <span className="flex min-h-10 items-center justify-center rounded-[10px] px-3 font-semibold text-muted transition-colors peer-checked:text-ink peer-focus-visible:outline-3 peer-focus-visible:outline-primary">
                        {option.label}
                    </span>
                </label>
            ))}
        </div>
    );
}

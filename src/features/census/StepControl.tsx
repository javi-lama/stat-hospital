import { cn } from '@/lib/cn';
import type { TaskStep } from '@/types/domain';
import { Icon } from '@/ui/Icon';

interface StepControlProps {
    steps: TaskStep[];
    /** Task, to name each step for screen readers. */
    description: string;
    onToggle: (index: number) => void;
}

/** Steps of a task as one bar that fills up. Steps show their initial until they are done. */
export function StepControl({ steps, description, onToggle }: StepControlProps) {
    const isComplete = steps.every((step) => step.value);

    return (
        <div role="group" aria-label="Pasos" className="flex shrink-0 rounded-full bg-fill p-[3px]">
            {steps.map((step, index) => (
                <button
                    key={index}
                    type="button"
                    role="checkbox"
                    aria-checked={step.value}
                    aria-label={`${step.label}: ${description}`}
                    title={step.label}
                    onClick={() => onToggle(index)}
                    className={cn(
                        // The invisible border makes a small segment easy to tap.
                        'group relative grid h-8 w-8.5 place-items-center rounded-full text-[13px] font-bold after:absolute after:inset-x-0 after:-inset-y-2',
                        'transition duration-150 ease-out active:scale-92 motion-reduce:active:scale-100',
                        !step.value && 'text-muted hover:bg-fill-strong hover:text-ink',
                        step.value && (isComplete ? 'bg-success text-on-success' : 'bg-primary text-on-primary'),
                        step.value && steps[index - 1]?.value && 'rounded-l-none',
                        step.value && steps[index + 1]?.value && 'rounded-r-none',
                    )}
                >
                    <span aria-hidden="true" className="col-start-1 row-start-1 transition-opacity duration-100 group-aria-checked:opacity-0">
                        {step.label.charAt(0)}
                    </span>
                    <Icon
                        name="check"
                        size={19}
                        className="col-start-1 row-start-1 scale-60 opacity-0 transition duration-160 ease-out group-aria-checked:scale-100 group-aria-checked:opacity-100 motion-reduce:transition-opacity"
                    />
                </button>
            ))}
        </div>
    );
}

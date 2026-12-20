import { cn } from '@/lib/cn';

export function Spinner({ className }: { className?: string }) {
    return (
        <div
            role="status"
            aria-label="Cargando"
            className={cn('size-7 animate-spin rounded-full border-3 border-fill-strong border-t-primary', className)}
        />
    );
}

export function FullPageSpinner() {
    return (
        <div className="grid min-h-dvh place-items-center">
            <Spinner />
        </div>
    );
}

import { cn } from '@/lib/cn';

export function Spinner({ className }: { className?: string }) {
    return (
        <div
            role="status"
            aria-label="Cargando"
            className={cn('animate-spin rounded-full size-8 border-b-2 border-primary', className)}
        />
    );
}

export function FullPageSpinner() {
    return (
        <div className="min-h-screen flex items-center justify-center bg-background-light">
            <Spinner className="size-12" />
        </div>
    );
}

import type { ReactNode } from 'react';

interface AuthShellProps {
    title: string;
    subtitle?: string;
    children: ReactNode;
}

/** Page of the screens before the board: login and ward selection. */
export function AuthShell({ title, subtitle, children }: AuthShellProps) {
    return (
        <div className="grid min-h-dvh grid-cols-1 place-items-center px-5 pt-[max(1.75rem,env(safe-area-inset-top))] pb-[max(1.75rem,env(safe-area-inset-bottom))]">
            <main className="w-full max-w-98 animate-fade">
                <img src="/logo.svg" alt="" className="mx-auto mb-3.5 size-19" />
                <h1 className="text-center text-[32px] leading-tight font-bold tracking-[-0.025em]">{title}</h1>
                {subtitle && <p className="mt-1.5 truncate text-center text-base text-muted">{subtitle}</p>}
                <div className="mt-6">{children}</div>
            </main>
        </div>
    );
}

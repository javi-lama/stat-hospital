import type { ReactNode } from 'react';
import { Icon } from './Icon';

/** Branded page around the card of the screens before the census: login and ward selection. */
export function AuthShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
    return (
        <div className="relative min-h-screen overflow-hidden bg-slate-50 flex flex-col items-center justify-center p-4">
            <div className="fixed top-0 left-0 w-full h-1 bg-primary" />
            <div className="fixed -bottom-24 -left-24 size-96 bg-primary/5 rounded-full blur-3xl pointer-events-none" />
            <div className="fixed -top-24 -right-24 size-96 bg-primary/5 rounded-full blur-3xl pointer-events-none" />

            <main className="w-full max-w-[440px] z-10">
                <div className="flex flex-col items-center mb-10 text-center">
                    <img src="/logo.svg" alt="" className="size-24 mb-4 drop-shadow-lg" />
                    <h1 className="text-2xl font-bold text-slate-900 leading-tight">STAT.</h1>
                    <p className="text-xs font-medium text-slate-500 uppercase tracking-widest">
                        Gestor de Flujo de Trabajo Hospitalario
                    </p>
                </div>

                <div className="bg-white rounded-2xl shadow-xl shadow-slate-200/50 border border-slate-100 p-8 sm:p-10">
                    {children}
                </div>

                <footer className="mt-8 flex flex-col items-center gap-4">
                    {footer}
                    <p className="flex items-center gap-2 px-6 py-2 bg-slate-100/50 rounded-full text-[11px] text-slate-500">
                        <Icon name="verified_user" size={16} className="text-emerald-500" />
                        Conexión cifrada (TLS)
                    </p>
                </footer>
            </main>
        </div>
    );
}

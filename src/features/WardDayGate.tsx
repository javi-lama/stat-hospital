import type { ReactNode } from 'react';
import { PullToRefresh } from '@/layout/PullToRefresh';
import { Icon } from '@/ui/Icon';
import type { Connection } from './useWardDay';

interface WardDayGateProps {
    isLoaded: boolean;
    hasFailed: boolean;
    connection: Connection;
    /** Reloads everything the screen shows. */
    onReload: () => Promise<void>;
    loadingText: string;
    children: ReactNode;
}

const BANNER_CLASS = 'mb-4 flex flex-wrap items-center gap-2 px-4 py-2 rounded-lg border text-sm font-medium';

/** Scroll area of a ward screen, refreshed by pulling down. */
export function WardDayGate(props: WardDayGateProps) {
    return (
        <PullToRefresh onRefresh={props.onReload}>
            <Content {...props} />
            <footer className="py-6 mt-8 text-center">
                <p className="text-[10px] text-slate-400 font-light tracking-wider">
                    STAT. © 2026 | Engineered for High-Performance Medicine by Divini Technologies
                </p>
            </footer>
        </PullToRefresh>
    );
}

/** Shows the data only once it is loaded, and says so when it may be out of date. */
function Content({ isLoaded, hasFailed, connection, onReload, loadingText, children }: WardDayGateProps) {
    const retryButton = (
        <button type="button" onClick={() => void onReload()} className="font-bold underline">Reintentar</button>
    );

    if (!isLoaded) {
        return (
            <div className="flex items-center justify-center min-h-[50vh]">
                {hasFailed ? (
                    <div role="alert" className="bg-red-50 text-red-600 p-4 rounded-lg border border-red-200 text-sm">
                        <p className="font-bold">No se pudieron cargar los datos</p>
                        <p className="mb-2">Revisa tu conexión e inténtalo de nuevo.</p>
                        {retryButton}
                    </div>
                ) : (
                    <p role="status" className="text-secondary animate-pulse">{loadingText}</p>
                )}
            </div>
        );
    }

    return (
        <>
            {hasFailed && (
                <div role="alert" className={`${BANNER_CLASS} bg-red-50 border-red-200 text-red-700`}>
                    <Icon name="warning" />
                    No se pudo actualizar: estás viendo los últimos datos recibidos.
                    {retryButton}
                </div>
            )}
            {connection === 'offline' && (
                <div role="status" className={`${BANNER_CLASS} bg-amber-50 border-amber-300 text-amber-800`}>
                    <Icon name="cloud_off" />
                    Sin conexión en vivo: los cambios de otros dispositivos pueden faltar.
                </div>
            )}
            {children}
        </>
    );
}

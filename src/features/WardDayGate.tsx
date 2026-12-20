import type { ReactNode } from 'react';
import { PullToRefresh } from '@/layout/PullToRefresh';
import { Button } from '@/ui/Button';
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

const BANNER_CLASS = 'mb-4 flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl px-4 py-3 font-medium';

/** Scroll area of a ward screen, refreshed by pulling down. */
export function WardDayGate(props: WardDayGateProps) {
    return (
        <PullToRefresh onRefresh={props.onReload}>
            <Content {...props} />
            <footer className="mt-10 pb-4 text-center text-xs text-muted">
                STAT. © 2026 · Divini Technologies
            </footer>
        </PullToRefresh>
    );
}

/** Shows the data only once it is loaded, and says so when it may be out of date. */
function Content({ isLoaded, hasFailed, connection, onReload, loadingText, children }: WardDayGateProps) {
    if (!isLoaded) {
        return (
            <div className="grid min-h-[50vh] place-items-center text-center">
                {hasFailed ? (
                    <div role="alert">
                        <p className="text-lg font-bold">No se pudieron cargar los datos</p>
                        <p className="mt-1 mb-4 text-muted">Revisa tu conexión e inténtalo de nuevo.</p>
                        <Button onClick={() => void onReload()}>Reintentar</Button>
                    </div>
                ) : (
                    <p role="status" className="animate-fade text-muted">{loadingText}</p>
                )}
            </div>
        );
    }

    return (
        <div className="animate-fade">
            {hasFailed && (
                <div role="alert" className={`${BANNER_CLASS} bg-danger-soft text-danger`}>
                    <Icon name="warning" size={20} />
                    No se pudo actualizar: estás viendo los últimos datos recibidos.
                    <button type="button" onClick={() => void onReload()} className="press font-bold underline">Reintentar</button>
                </div>
            )}
            {connection === 'offline' && (
                <div role="status" className={`${BANNER_CLASS} bg-warning-soft text-warning`}>
                    <Icon name="cloud_off" size={20} />
                    Sin conexión en vivo: los cambios de otros dispositivos pueden faltar.
                </div>
            )}
            {children}
        </div>
    );
}

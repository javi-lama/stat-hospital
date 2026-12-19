import { useEffect } from 'react';
import { useRouteError } from 'react-router-dom';

/** Shown when a screen crashes, or when its code cannot be downloaded. */
export function RouteError() {
    const error = useRouteError();
    useEffect(() => console.error('[route]', error), [error]);

    return (
        <div className="min-h-screen flex flex-col items-center justify-center gap-4 p-4 text-center bg-background-light">
            <h1 className="text-xl font-bold">No se pudo mostrar esta pantalla</h1>
            <p className="max-w-sm text-sm text-slate-600">
                Puede haber una versión nueva de STAT. o un fallo de conexión. Lo que ya guardaste no se pierde.
            </p>
            <button
                type="button"
                onClick={() => window.location.reload()}
                className="min-h-11 px-6 bg-primary hover:bg-primary-hover text-white text-sm font-bold rounded-lg transition-colors"
            >
                Recargar
            </button>
        </div>
    );
}

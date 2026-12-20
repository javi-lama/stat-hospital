import { useEffect } from 'react';
import { useRouteError } from 'react-router-dom';
import { Button } from '@/ui/Button';

/** Shown when a screen crashes, or when its code cannot be downloaded. */
export function RouteError() {
    const error = useRouteError();
    useEffect(() => console.error('[route]', error), [error]);

    return (
        <div className="grid min-h-dvh place-items-center p-5 text-center">
            <div>
                <h1 className="text-xl font-bold">No se pudo mostrar esta pantalla</h1>
                <p className="mt-2 mb-5 max-w-sm text-muted">
                    Puede haber una versión nueva de STAT. o un fallo de conexión. Lo que ya guardaste no se pierde.
                </p>
                <Button variant="filled" onClick={() => window.location.reload()}>Recargar</Button>
            </div>
        </div>
    );
}

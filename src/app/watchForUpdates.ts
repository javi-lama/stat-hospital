import { toast } from 'sonner';
import { registerSW } from 'virtual:pwa-register';

const CHECK_EVERY_MS = 60 * 60 * 1000;

/**
 * Installs the service worker and offers new versions as they are deployed.
 * It asks first: reloading on its own could discard a task being typed.
 */
export const watchForUpdates = () => {
    const update = registerSW({
        onNeedRefresh: () => {
            toast.info('Hay una versión nueva de STAT.', {
                id: 'pwa-update',
                duration: Infinity,
                action: { label: 'ACTUALIZAR', onClick: () => void update(true) },
            });
        },
        onRegisteredSW: (_url, registration) => {
            // Ward screens stay open for days, and browsers only check when a page loads.
            if (registration) setInterval(() => void registration.update().catch(() => undefined), CHECK_EVERY_MS);
        },
    });
};

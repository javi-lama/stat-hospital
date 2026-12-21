import { toast } from 'sonner';
import { signOut } from '@/services/auth';

export const signOutWithFeedback = async (): Promise<void> => {
    try {
        const { wasOffline } = await signOut();
        if (wasOffline) toast.info('Sesión cerrada en este equipo (sin conexión)');
    } catch (error) {
        console.error('[sign-out]', error);
        toast.error('No se pudo cerrar la sesión en este equipo');
    }
};

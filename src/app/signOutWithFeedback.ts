import { toast } from 'sonner';
import { signOut } from '@/services/auth';

export const signOutWithFeedback = async (): Promise<void> => {
    try {
        await signOut();
    } catch (error) {
        console.error('[sign-out]', error);
        toast.error('Sin conexión: la sesión sigue abierta en este equipo');
    }
};

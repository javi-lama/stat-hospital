import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAppContext } from '@/app/useAppContext';
import { isInvalidCredentials, signIn } from '@/services/auth';
import { AuthShell } from '@/ui/AuthShell';
import { Icon } from '@/ui/Icon';

const loginSchema = z.object({
    email: z.string().trim().pipe(z.email('Escribe un correo válido')),
    password: z.string().min(1, 'Escribe tu contraseña'),
});

const INPUT_CLASS = 'block w-full pl-10 pr-10 py-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm';
const ICON_CLASS = 'absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400 group-focus-within:text-primary transition-colors';

export function LoginPage() {
    const { session } = useAppContext();
    const [isPasswordVisible, setIsPasswordVisible] = useState(false);
    const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
        resolver: zodResolver(loginSchema),
        defaultValues: { email: '', password: '' },
    });

    if (session) return <Navigate to="/" replace />;

    const onSubmit = handleSubmit(async ({ email, password }) => {
        try {
            await signIn(email, password);
        } catch (error) {
            if (isInvalidCredentials(error)) {
                toast.error('Correo o contraseña incorrectos');
                return;
            }
            console.error('[login]', error);
            toast.error('No se pudo iniciar sesión. Revisa tu conexión e inténtalo de nuevo.');
        }
    });

    return (
        <AuthShell>
            <div className="mb-8">
                <h2 className="text-xl font-semibold text-slate-900">Iniciar Sesión</h2>
                <p className="text-slate-500 text-sm mt-1">Accede a las tareas de tu sala y pacientes de forma segura.</p>
            </div>

            <form onSubmit={onSubmit} noValidate className="space-y-6">
                <div className="space-y-2">
                    <label className="block text-sm font-medium text-slate-700" htmlFor="email">Correo</label>
                    <div className="relative group">
                        <Icon name="badge" className={ICON_CLASS} />
                        <input
                            id="email"
                            type="email"
                            autoComplete="username"
                            placeholder="nombre@hospital.org"
                            aria-invalid={Boolean(errors.email)}
                            className={INPUT_CLASS}
                            {...register('email')}
                        />
                    </div>
                    {errors.email && <p role="alert" className="text-red-500 text-xs">{errors.email.message}</p>}
                </div>

                <div className="space-y-2">
                    <label className="block text-sm font-medium text-slate-700" htmlFor="password">Contraseña</label>
                    <div className="relative group">
                        <Icon name="lock_open" className={ICON_CLASS} />
                        <input
                            id="password"
                            type={isPasswordVisible ? 'text' : 'password'}
                            autoComplete="current-password"
                            placeholder="••••••••"
                            aria-invalid={Boolean(errors.password)}
                            className={INPUT_CLASS}
                            {...register('password')}
                        />
                        <button
                            type="button"
                            aria-label={isPasswordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                            onClick={() => setIsPasswordVisible(!isPasswordVisible)}
                            className="absolute inset-y-0 right-0 px-3 flex items-center text-slate-400 hover:text-slate-600"
                        >
                            <Icon name={isPasswordVisible ? 'visibility_off' : 'visibility'} />
                        </button>
                    </div>
                    {errors.password && <p role="alert" className="text-red-500 text-xs">{errors.password.message}</p>}
                </div>

                <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-lg shadow-sm text-sm font-semibold text-white bg-primary hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary transition-all active:scale-[0.98] disabled:opacity-70 disabled:cursor-not-allowed"
                >
                    {isSubmitting ? (
                        <span className="animate-pulse">Iniciando sesión...</span>
                    ) : (
                        <>
                            Iniciar Sesión
                            <Icon name="arrow_forward" />
                        </>
                    )}
                </button>
            </form>
        </AuthShell>
    );
}

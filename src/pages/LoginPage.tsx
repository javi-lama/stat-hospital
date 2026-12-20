import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Navigate } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { useAppContext } from '@/app/useAppContext';
import { isInvalidCredentials, signIn } from '@/services/auth';
import { AuthShell } from '@/ui/AuthShell';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';

const loginSchema = z.object({
    email: z.string().trim().pipe(z.email('Escribe un correo válido')),
    password: z.string().min(1, 'Escribe tu contraseña'),
});

const FIELD_CLASS = 'flex min-h-13.5 items-center gap-3 px-4';
const INPUT_CLASS = 'h-13.5 min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-muted';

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

    const errorMessage = errors.email?.message ?? errors.password?.message;

    return (
        <AuthShell title="STAT." subtitle="Las tareas de tu sala, al día.">
            <form onSubmit={onSubmit} noValidate>
                <div className="divide-y divide-separator rounded-[20px] bg-card shadow-card has-[input:focus]:outline-2 has-[input:focus]:outline-primary">
                    <div className={FIELD_CLASS}>
                        <label htmlFor="email" className="w-23.5 shrink-0 font-medium">Correo</label>
                        <input
                            id="email"
                            type="email"
                            autoComplete="username"
                            placeholder="nombre@hospital.org"
                            aria-invalid={Boolean(errors.email)}
                            aria-describedby="login-error"
                            className={INPUT_CLASS}
                            {...register('email')}
                        />
                    </div>
                    <div className={FIELD_CLASS}>
                        <label htmlFor="password" className="w-23.5 shrink-0 font-medium">Contraseña</label>
                        <input
                            id="password"
                            type={isPasswordVisible ? 'text' : 'password'}
                            autoComplete="current-password"
                            aria-invalid={Boolean(errors.password)}
                            aria-describedby="login-error"
                            className={INPUT_CLASS}
                            {...register('password')}
                        />
                        <button
                            type="button"
                            aria-label={isPasswordVisible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                            onClick={() => setIsPasswordVisible(!isPasswordVisible)}
                            className="press -mr-2.5 grid size-11 shrink-0 place-items-center rounded-full text-muted"
                        >
                            <Icon name={isPasswordVisible ? 'visibility_off' : 'visibility'} />
                        </button>
                    </div>
                </div>
                <p id="login-error" role="alert" className="px-4 text-danger not-empty:mt-2.5">{errorMessage}</p>

                <Button type="submit" size="lg" variant="filled" disabled={isSubmitting} className="mt-4.5 w-full">
                    {isSubmitting ? 'Iniciando sesión…' : 'Iniciar sesión'}
                </Button>
            </form>
        </AuthShell>
    );
}

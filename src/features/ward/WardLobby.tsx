import { useEffect, useState } from 'react';
import { signOutWithFeedback } from '@/app/signOutWithFeedback';
import { useAppContext } from '@/app/useAppContext';
import { cn } from '@/lib/cn';
import { listWards } from '@/services/wards';
import type { Ward } from '@/types/domain';
import { AuthShell } from '@/ui/AuthShell';
import { Icon } from '@/ui/Icon';
import { Spinner } from '@/ui/Spinner';

const greetingName = (email: string | undefined): string => {
    const name = email?.split('@')[0];
    return name ? name.charAt(0).toUpperCase() + name.slice(1) : '';
};

export function WardLobby() {
    const { session, recentWards, setWard } = useAppContext();
    const [wards, setWards] = useState<Ward[]>([]);
    const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
    const [attempt, setAttempt] = useState(1);
    const [selectedId, setSelectedId] = useState('');

    useEffect(() => {
        let isCurrent = true;
        listWards()
            .then((list) => {
                if (!isCurrent) return;
                setWards(list);
                setStatus('ready');
            })
            .catch((error: unknown) => {
                console.error('[wards] load failed:', error);
                if (isCurrent) setStatus('failed');
            });
        return () => {
            isCurrent = false;
        };
    }, [attempt]);

    const retry = () => {
        setStatus('loading');
        setAttempt(attempt + 1);
    };

    const selectedWard = [...wards, ...recentWards].find((ward) => ward.id === selectedId);
    const isLoading = status === 'loading';

    return (
        <AuthShell
            footer={(
                <button
                    type="button"
                    onClick={() => void signOutWithFeedback()}
                    className="text-[10px] font-bold text-slate-500 uppercase tracking-wider hover:text-slate-700 transition-colors"
                >
                    Cambiar usuario
                </button>
            )}
        >
            <div className="text-center mb-8">
                <h2 className="text-xl sm:text-2xl font-bold text-slate-800 mb-2">
                    ¡Bienvenido, Dr. {greetingName(session?.user.email)}!
                </h2>
                <p className="text-sm text-slate-500">
                    Selecciona tu lugar de trabajo para hoy para configurar tu entorno.
                </p>
            </div>

            <div className="mb-6">
                <label htmlFor="ward" className="block text-xs font-bold text-slate-700 mb-2">Servicio</label>
                <div className="relative">
                    <Icon name="local_hospital" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
                    <select
                        id="ward"
                        value={selectedId}
                        onChange={(event) => setSelectedId(event.target.value)}
                        disabled={isLoading}
                        className="w-full appearance-none bg-slate-50 border border-slate-200 text-slate-700 py-3 pl-11 pr-10 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors disabled:opacity-50"
                    >
                        <option value="" disabled>
                            {isLoading ? 'Cargando servicios...' : 'Selecciona un servicio...'}
                        </option>
                        {wards.map((ward) => <option key={ward.id} value={ward.id}>{ward.name}</option>)}
                    </select>
                    <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center px-4 text-slate-400">
                        {isLoading ? <Spinner className="size-4" /> : <Icon name="expand_more" />}
                    </div>
                </div>
                {status === 'failed' && (
                    <p role="alert" className="mt-2 text-xs text-red-600">
                        No se pudieron cargar los servicios.{' '}
                        <button type="button" onClick={retry} className="font-bold underline">Reintentar</button>
                    </p>
                )}
            </div>

            {recentWards.length > 0 && (
                <div className="mb-8">
                    <p className="text-[10px] font-bold text-slate-400 uppercase mb-3 tracking-wider">Servicios Recientes</p>
                    <div className="flex flex-wrap gap-2">
                        {recentWards.map((ward) => (
                            <button
                                key={ward.id}
                                type="button"
                                aria-pressed={selectedId === ward.id}
                                onClick={() => setSelectedId(ward.id)}
                                className={cn(
                                    'text-xs px-4 py-2 rounded-full border transition-all',
                                    selectedId === ward.id
                                        ? 'bg-primary/10 border-primary text-primary font-semibold'
                                        : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50',
                                )}
                            >
                                {ward.name}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            <button
                type="button"
                onClick={() => selectedWard && setWard(selectedWard)}
                disabled={!selectedWard}
                className="w-full bg-primary hover:bg-primary-hover text-white font-semibold py-3.5 px-4 rounded-lg transition-all flex items-center justify-center gap-2 shadow-sm disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.98]"
            >
                Continuar
                <Icon name="arrow_forward" />
            </button>
        </AuthShell>
    );
}

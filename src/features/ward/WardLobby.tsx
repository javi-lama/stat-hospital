import { useEffect, useState } from 'react';
import { signOutWithFeedback } from '@/app/signOutWithFeedback';
import { useAppContext } from '@/app/useAppContext';
import { listWards } from '@/services/wards';
import type { Ward } from '@/types/domain';
import { AuthShell } from '@/ui/AuthShell';
import { Button } from '@/ui/Button';
import { Icon } from '@/ui/Icon';
import { Spinner } from '@/ui/Spinner';

interface WardListProps {
    title: string;
    wards: Ward[];
    onSelect: (ward: Ward) => void;
}

function WardList({ title, wards, onSelect }: WardListProps) {
    return (
        <section className="mt-5.5">
            <h2 className="mx-4 mb-2 text-sm font-semibold text-muted">{title}</h2>
            <ul className="divide-y divide-separator overflow-hidden rounded-[20px] bg-card shadow-card">
                {wards.map((ward) => (
                    <li key={ward.id}>
                        <button
                            type="button"
                            onClick={() => onSelect(ward)}
                            className="flex min-h-13.5 w-full items-center gap-3 px-4 text-left text-base font-medium -outline-offset-3 hover:bg-fill active:bg-fill"
                        >
                            <Icon name="bed" size={22} className="text-primary" />
                            <span className="min-w-0 flex-1 truncate">{ward.name}</span>
                            <Icon name="chevron_right" size={22} className="text-muted" />
                        </button>
                    </li>
                ))}
            </ul>
        </section>
    );
}

export function WardLobby() {
    const { session, recentWards, setWard } = useAppContext();
    const [wards, setWards] = useState<Ward[]>([]);
    const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
    const [attempt, setAttempt] = useState(1);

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

    return (
        <AuthShell title="Elige tu servicio" subtitle={session?.user.email}>
            {recentWards.length > 0 && <WardList title="Recientes" wards={recentWards} onSelect={setWard} />}

            {status === 'loading' && <Spinner className="mx-auto mt-8" />}
            {status === 'failed' && (
                <div role="alert" className="mt-8 text-center">
                    <p className="mb-3 font-medium">No se pudieron cargar los servicios.</p>
                    <Button onClick={retry}>Reintentar</Button>
                </div>
            )}
            {status === 'ready' && <WardList title="Todos los servicios" wards={wards} onSelect={setWard} />}

            <button
                type="button"
                onClick={() => void signOutWithFeedback()}
                className="press mx-auto mt-5 block min-h-11 px-4 font-semibold text-primary"
            >
                Cambiar de usuario
            </button>
        </AuthShell>
    );
}

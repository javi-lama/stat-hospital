import { useMemo, type ReactNode } from 'react';
import { cn } from '@/lib/cn';
import { calculateTaskProgress } from '@/lib/progressUtils';
import type { CensusPatient, TaskType } from '@/types/domain';
import { CircularProgress } from '@/ui/CircularProgress';
import { Icon } from '@/ui/Icon';
import type { IconName } from '@/ui/iconNames';

const PENDING_CARDS: { type: TaskType; label: string; icon: IconName; accent: string; text: string; badge: string }[] = [
    { type: 'lab', label: 'Labs Pendientes', icon: 'biotech', accent: 'border-l-primary', text: 'text-primary', badge: 'bg-primary/10' },
    { type: 'consult', label: 'Consultas Pendientes', icon: 'stethoscope', accent: 'border-l-success', text: 'text-success', badge: 'bg-green-50' },
    { type: 'imaging', label: 'Imágenes Pendientes', icon: 'radiology', accent: 'border-l-purple-500', text: 'text-purple-600', badge: 'bg-purple-50' },
];

function StatCard({ label, accent, aside, children }: { label: string; accent: string; aside: ReactNode; children: ReactNode }) {
    return (
        <div className={cn('bg-white p-4 rounded-xl border border-border-light border-l-4 shadow-sm flex items-center justify-between min-h-[100px]', accent)}>
            <div>
                <p className="text-xs text-secondary font-semibold uppercase">{label}</p>
                {children}
            </div>
            {aside}
        </div>
    );
}

export function CensusStatsGrid({ patients }: { patients: CensusPatient[] }) {
    const { progress, pendingOf } = useMemo(() => {
        const tasks = patients.flatMap((patient) => patient.tasks);
        const pendingOf = (type: TaskType) => tasks.filter((task) => task.type === type && !task.isCompleted).length;
        return { progress: calculateTaskProgress(tasks), pendingOf };
    }, [patients]);

    return (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
            <StatCard
                label="Progreso Diario"
                accent="border-l-primary"
                aside={(
                    <CircularProgress
                        percentage={progress.percentage}
                        size={40}
                        strokeWidth={4}
                        className={progress.textClass}
                        trackClassName="text-gray-200"
                    >
                        <Icon name="data_usage" size={20} className={cn(progress.textClass)} />
                    </CircularProgress>
                )}
            >
                <div className="flex items-baseline gap-1 mt-1">
                    <p className={cn('text-2xl font-bold', progress.textClass)}>{progress.percentage}%</p>
                    <p className="text-[10px] text-secondary font-medium">{progress.completedSteps}/{progress.totalSteps}</p>
                </div>
            </StatCard>
            {PENDING_CARDS.map(({ type, label, icon, accent, text, badge }) => (
                <StatCard
                    key={type}
                    label={label}
                    accent={accent}
                    aside={<div className={cn('size-10 rounded-full flex items-center justify-center', badge, text)}><Icon name={icon} /></div>}
                >
                    <p className={cn('text-2xl font-bold', text)}>{pendingOf(type)}</p>
                </StatCard>
            ))}
        </div>
    );
}

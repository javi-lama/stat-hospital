import type { MouseEventHandler } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { Icon } from '@/ui/Icon';
import type { IconName } from '@/ui/iconNames';
import { SegmentThumb } from '@/ui/SegmentedControl';

const SECTIONS: { path: string; label: string; icon: IconName }[] = [
    { path: '/', label: 'Tareas', icon: 'checklist' },
    { path: '/evos', label: 'Evoluciones', icon: 'water_drop' },
];

const useSectionIndex = () => {
    const { pathname } = useLocation();
    return Math.max(0, SECTIONS.findIndex((section) => section.path === pathname));
};

/** Screens of the ward, from `sm` up. */
export function SectionTabs() {
    const index = useSectionIndex();

    return (
        <nav aria-label="Secciones" className="relative hidden grid-flow-col auto-cols-fr rounded-full bg-fill p-[3px] sm:grid">
            <SegmentThumb index={index} count={SECTIONS.length} className="rounded-full" />
            {SECTIONS.map(({ path, label }) => (
                <NavLink
                    key={path}
                    to={path}
                    className={({ isActive }) => cn(
                        'relative flex min-h-[34px] items-center justify-center rounded-full px-4 font-semibold whitespace-nowrap transition-colors',
                        isActive ? 'text-ink' : 'text-muted hover:text-ink',
                    )}
                >
                    {label}
                </NavLink>
            ))}
        </nav>
    );
}

/** Screens of the ward on phones, within reach of the thumb, next to the button to add a task. */
export function TabBar({ onNewTask }: { onNewTask?: MouseEventHandler<HTMLButtonElement> }) {
    const index = useSectionIndex();

    return (
        <div className="absolute inset-x-4 bottom-[max(1rem,env(safe-area-inset-bottom))] z-20 flex gap-2.5 sm:hidden">
            <nav aria-label="Secciones" className="glass relative grid flex-1 auto-cols-fr grid-flow-col rounded-full p-[3px] shadow-float inset-ring inset-ring-separator">
                <SegmentThumb index={index} count={SECTIONS.length} className="rounded-full bg-primary-soft shadow-none" />
                {SECTIONS.map(({ path, label, icon }) => (
                    <NavLink
                        key={path}
                        to={path}
                        className={({ isActive }) => cn(
                            'relative flex h-13 flex-col items-center justify-center gap-0.5 rounded-full text-[13px] leading-none font-semibold transition-colors',
                            isActive ? 'text-primary' : 'text-ink/75',
                        )}
                    >
                        <Icon name={icon} size={22} />
                        {label}
                    </NavLink>
                ))}
            </nav>
            {onNewTask && (
                <button
                    type="button"
                    aria-label="Añadir tarea"
                    onClick={onNewTask}
                    className="press grid size-14.5 shrink-0 place-items-center rounded-full bg-primary text-on-primary shadow-float"
                >
                    <Icon name="add" size={28} />
                </button>
            )}
        </div>
    );
}

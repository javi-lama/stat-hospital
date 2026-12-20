import type { MouseEventHandler, ReactNode } from 'react';
import { signOutWithFeedback } from '@/app/signOutWithFeedback';
import { useAppContext } from '@/app/useAppContext';
import { Button } from '@/ui/Button';
import { DropdownMenu, MenuItem } from '@/ui/DropdownMenu';
import { Icon } from '@/ui/Icon';
import { SectionTabs } from './SectionTabs';

interface HeaderBarProps {
    wardName: string;
    /** The day selector. */
    children: ReactNode;
    /** Missing on screens without tasks. */
    onNewTask?: MouseEventHandler<HTMLButtonElement>;
}

/** Glass bar over the screens of a ward. It gains a shadow once content scrolls under it. */
export function HeaderBar({ wardName, children, onNewTask }: HeaderBarProps) {
    const { session, clearActiveWard } = useAppContext();

    return (
        <header className="glass absolute inset-x-0 top-0 z-20 h-(--bar) pt-[env(safe-area-inset-top)] transition-shadow duration-200 group-has-[main[data-scrolled=true]]/frame:shadow-[0_0.5px_0_var(--color-separator),0_6px_22px_rgb(15_24_27/0.06)]">
            <div className="flex h-full items-center gap-2 pr-[max(0.75rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] sm:gap-3 sm:px-5">
                <DropdownMenu
                    label={wardName}
                    trigger={(props) => (
                        <button
                            {...props}
                            type="button"
                            aria-label={`Servicio: ${wardName}. Abrir menú`}
                            className="press flex min-h-11 min-w-0 items-center gap-2.5 rounded-xl"
                        >
                            <img src="/logo.svg" alt="" className="size-9 shrink-0" />
                            <span className="hidden truncate text-base font-semibold md:block">{wardName}</span>
                            <Icon name="expand_more" size={20} className="-ml-1.5 text-muted" />
                        </button>
                    )}
                >
                    <p className="truncate px-3 pt-1 pb-2 text-[13px] text-muted sm:pt-2">{session?.user.email}</p>
                    <MenuItem icon="swap_horiz" onSelect={clearActiveWard}>Cambiar de servicio</MenuItem>
                    <MenuItem icon="logout" onSelect={() => void signOutWithFeedback()}>Cerrar sesión</MenuItem>
                </DropdownMenu>

                <SectionTabs />
                <span className="flex-1" />
                {children}

                {onNewTask && (
                    <Button
                        variant="filled"
                        icon="add"
                        aria-label="Añadir tarea"
                        onClick={onNewTask}
                        className="hidden sm:inline-flex max-lg:w-10 max-lg:px-0"
                    >
                        <span className="hidden lg:inline">Tarea</span>
                    </Button>
                )}
                {/* Always in view: ward computers are shared. */}
                <Button onClick={() => void signOutWithFeedback()} className="hidden lg:inline-flex">Salir</Button>
            </div>
        </header>
    );
}

import { signOutWithFeedback } from '@/app/signOutWithFeedback';
import { useAppContext } from '@/app/useAppContext';
import { DropdownMenu } from '@/ui/DropdownMenu';
import { Icon } from '@/ui/Icon';

export function HeaderBar({ wardName }: { wardName: string }) {
    const { session, clearActiveWard } = useAppContext();

    return (
        <header className="flex-none flex items-center justify-between border-b border-border-light bg-white px-4 sm:px-8 py-3 z-30 shadow-sm sticky top-0">
            <div className="flex items-center gap-6 min-w-0">
                <div className="flex items-center gap-3 shrink-0">
                    <img src="/logo.svg" alt="STAT." className="size-10 drop-shadow-sm" />
                    <span className="text-2xl font-bold leading-tight tracking-tight text-slate-800 hidden sm:block">STAT.</span>
                </div>
                <div className="h-8 w-px bg-slate-200 hidden md:block" />
                <div className="flex items-center gap-2 truncate">
                    <span className="text-sm text-slate-500 hidden md:inline-block">Trabajando en:</span>
                    <span className="bg-primary/10 border border-primary/20 px-3 py-1 rounded-md text-sm font-bold text-primary truncate uppercase tracking-wider">
                        {wardName}
                    </span>
                </div>
            </div>

            <div className="flex items-center gap-4 sm:gap-6 shrink-0">
                <DropdownMenu
                    panelClassName="absolute right-0 top-full mt-2 rounded-lg border-slate-200 min-w-[200px] overflow-hidden"
                    trigger={(props) => (
                        <button
                            {...props}
                            type="button"
                            aria-label="Configuración"
                            className="text-slate-400 hover:text-slate-600 transition-colors flex items-center justify-center rounded-full hover:bg-slate-100 p-2"
                        >
                            <Icon name="settings" />
                        </button>
                    )}
                >
                    <button
                        type="button"
                        onClick={clearActiveWard}
                        className="w-full px-4 py-3 text-left text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-3 transition-colors"
                    >
                        <Icon name="swap_horiz" className="text-slate-500" />
                        Cambiar de Servicio
                    </button>
                </DropdownMenu>

                <div className="h-6 w-px bg-slate-200 hidden sm:block" />

                <div className="hidden sm:flex items-center gap-3">
                    <div className="bg-slate-100 border border-slate-200 rounded-md p-1.5 flex items-center justify-center text-slate-500">
                        <Icon name="person" />
                    </div>
                    <p className="text-sm font-medium text-slate-700 hidden lg:block truncate max-w-[150px]">
                        {session?.user.email}
                    </p>
                </div>

                <button
                    type="button"
                    onClick={() => void signOutWithFeedback()}
                    className="text-sm font-medium text-rose-500 hover:text-rose-600 transition-colors ml-2"
                >
                    Cerrar Sesión
                </button>
            </div>
        </header>
    );
}

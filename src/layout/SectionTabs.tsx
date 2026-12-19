import { NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/cn';
import { DropdownMenu } from '@/ui/DropdownMenu';
import { Icon } from '@/ui/Icon';

const SECTIONS = [
    { path: '/', label: 'DASHBOARD' },
    { path: '/evos', label: 'EVOS & BH' },
];

/** Screens of the ward: a menu on phones, tabs from sm up. */
export function SectionTabs() {
    const { pathname } = useLocation();
    const current = SECTIONS.find((section) => section.path === pathname);

    return (
        <nav>
            <DropdownMenu
                className="sm:hidden"
                panelClassName="absolute top-full left-0 mt-1 rounded-lg border-slate-200 min-w-[160px] overflow-hidden"
                trigger={(props) => (
                    <button
                        {...props}
                        type="button"
                        className="flex items-center gap-1 px-3 py-1.5 bg-primary text-white font-bold text-sm tracking-wider whitespace-nowrap rounded-lg shadow-sm"
                    >
                        {current?.label}
                        <Icon
                            name="expand_more"
                            className={cn('transition-transform', props['aria-expanded'] && 'rotate-180')}
                        />
                    </button>
                )}
            >
                {SECTIONS.map(({ path, label }) => (
                    <NavLink
                        key={path}
                        to={path}
                        className={({ isActive }) => cn(
                            'w-full px-4 py-3 text-sm font-bold tracking-wider flex items-center justify-between',
                            isActive ? 'bg-primary/10 text-primary' : 'text-slate-600 hover:bg-slate-50',
                        )}
                    >
                        {label}
                        {path === pathname && <Icon name="check" />}
                    </NavLink>
                ))}
            </DropdownMenu>

            <div className="hidden sm:flex items-center gap-2">
                {SECTIONS.map(({ path, label }) => (
                    <NavLink
                        key={path}
                        to={path}
                        className={({ isActive }) => cn(
                            'px-6 py-2 font-bold text-sm tracking-wider rounded-lg whitespace-nowrap transition-colors',
                            isActive ? 'bg-primary text-white shadow-sm' : 'bg-slate-100 text-slate-500 hover:bg-slate-200',
                        )}
                    >
                        {label}
                    </NavLink>
                ))}
            </div>
        </nav>
    );
}

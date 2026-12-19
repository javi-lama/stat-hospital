import { lazy, Suspense, useState, useSyncExternalStore } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useCensus } from '@/features/census/useCensus';
import { addDays, formatDateForDB } from '@/lib/dateUtils';
import type { Ward } from '@/types/domain';
import { Icon } from '@/ui/Icon';
import { useEscape } from '@/ui/useEscape';
import { DateNavigator } from './DateNavigator';
import { HeaderBar } from './HeaderBar';
import { SectionTabs } from './SectionTabs';
import { useToday } from './useToday';
import type { Workspace } from './useWorkspace';

const NewTaskForm = lazy(async () => ({ default: (await import('@/features/census/NewTaskForm')).NewTaskForm }));

const XL_QUERY = '(min-width: 1280px)';
const subscribeDesktop = (onChange: () => void) => {
    const media = window.matchMedia(XL_QUERY);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
};
const useIsDesktop = () => useSyncExternalStore(subscribeDesktop, () => window.matchMedia(XL_QUERY).matches);

/** Frame of a ward: header, day selector, the current screen and the new-task form. */
export function WardWorkspace({ ward }: { ward: Ward }) {
    const [selectedDate, setSelectedDate] = useState(() => new Date());
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const isDesktop = useIsDesktop();
    const today = useToday();
    const day = formatDateForDB(selectedDate);
    const isToday = day === today;
    const census = useCensus(ward.id, day);
    const isCensusScreen = useLocation().pathname === '/';
    const moveDate = (days: number) => {
        // iOS keeps the focus in the field: save what was typed under its own day.
        if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
        setSelectedDate((date) => addDays(date, days));
    };
    const closeDrawer = () => setIsDrawerOpen(false);
    useEscape(isDrawerOpen, closeDrawer);

    const workspace: Workspace = { ward, selectedDate, isToday, census };
    const newTaskProps = {
        patients: census.patients,
        selectedDate,
        isToday,
        onCreate: census.actions.addTask,
        onCorrectedToToday: () => setSelectedDate(new Date()),
    };

    return (
        <div className="flex flex-col h-screen bg-background-light text-text-main overflow-hidden">
            <HeaderBar wardName={ward.name} />

            <div className="flex-none w-full bg-white border-b border-border-light z-20 shadow-sm flex items-center px-4 sm:px-8 py-2 gap-2 sm:gap-4">
                <DateNavigator date={selectedDate} today={today} onMove={moveDate} />
                <SectionTabs />
            </div>

            <div className="flex flex-1 overflow-hidden relative bg-slate-50">
                <Outlet context={workspace} />

                {isCensusScreen && (
                    <>
                        {isDesktop && (
                            <aside className="w-80 2xl:w-96 z-20 flex flex-col border-l border-border-light bg-surface-light shrink-0">
                                <Suspense>
                                    <NewTaskForm {...newTaskProps} />
                                </Suspense>
                            </aside>
                        )}

                        {!isDesktop && (
                            <button
                                type="button"
                                onClick={() => setIsDrawerOpen(true)}
                                aria-label="Añadir Tarea"
                                className="fixed bottom-6 right-6 size-14 bg-primary text-white rounded-full shadow-lg shadow-primary/40 flex items-center justify-center hover:bg-primary-hover hover:scale-105 transition-all z-40"
                            >
                                <Icon name="add" />
                            </button>
                        )}

                        {!isDesktop && isDrawerOpen && (
                            <div role="dialog" aria-modal="true" aria-label="Añadir Tarea" className="fixed inset-0 z-50 flex justify-end">
                                <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={closeDrawer} />
                                <div className="relative w-full max-w-sm h-full bg-surface-light shadow-2xl flex flex-col">
                                    <button
                                        type="button"
                                        onClick={closeDrawer}
                                        aria-label="Cerrar"
                                        className="absolute top-4 right-4 z-10 size-11 flex items-center justify-center rounded-full bg-gray-200 hover:bg-gray-300 transition-colors"
                                    >
                                        <Icon name="close" />
                                    </button>
                                    <Suspense>
                                        <NewTaskForm {...newTaskProps} onCreated={closeDrawer} onCancel={closeDrawer} />
                                    </Suspense>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </div>
        </div>
    );
}

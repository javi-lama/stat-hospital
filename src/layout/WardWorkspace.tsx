import { lazy, Suspense, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useCensus } from '@/features/census/useCensus';
import { addDays, formatDateForDB } from '@/lib/dateUtils';
import type { Ward } from '@/types/domain';
import { Icon } from '@/ui/Icon';
import { useEscape } from '@/ui/useEscape';
import { DateNavigator } from './DateNavigator';
import { HeaderBar } from './HeaderBar';
import { PullToRefresh } from './PullToRefresh';
import { SectionTabs } from './SectionTabs';
import { useToday } from './useToday';
import type { Workspace } from './useWorkspace';

const NewTaskForm = lazy(async () => ({ default: (await import('@/features/census/NewTaskForm')).NewTaskForm }));

/** Frame of a ward: header, day selector, the current screen and the new-task form. */
export function WardWorkspace({ ward }: { ward: Ward }) {
    const [selectedDate, setSelectedDate] = useState(() => new Date());
    const [isDrawerOpen, setIsDrawerOpen] = useState(false);
    const today = useToday();
    const day = formatDateForDB(selectedDate);
    const isToday = day === today;
    const census = useCensus(ward.id, day);
    const isCensusScreen = useLocation().pathname === '/';
    const moveDate = (days: number) => setSelectedDate((date) => addDays(date, days));
    const closeDrawer = () => setIsDrawerOpen(false);
    useEscape(isDrawerOpen, closeDrawer);

    const workspace: Workspace = { ward, selectedDate, isToday, census };
    const newTaskProps = { patients: census.patients, selectedDate, isToday, onCreate: census.actions.addTask };

    return (
        <div className="flex flex-col h-screen bg-background-light text-text-main overflow-hidden">
            <HeaderBar wardName={ward.name} />

            <div className="flex-none w-full bg-white border-b border-border-light z-20 shadow-sm flex items-center px-4 sm:px-8 py-2 gap-2 sm:gap-4">
                <DateNavigator date={selectedDate} today={today} onMove={moveDate} />
                <SectionTabs />
            </div>

            <div className="flex flex-1 overflow-hidden relative bg-slate-50">
                <PullToRefresh onRefresh={census.reload}>
                    <Outlet context={workspace} />
                    <footer className="py-6 mt-8 text-center">
                        <p className="text-[10px] text-slate-400 font-light tracking-wider">
                            STAT. © 2026 | Engineered for High-Performance Medicine by Divini Technologies
                        </p>
                    </footer>
                </PullToRefresh>

                {isCensusScreen && (
                    <>
                        <aside className="w-80 2xl:w-96 z-20 hidden xl:flex flex-col border-l border-border-light bg-surface-light shrink-0">
                            <Suspense>
                                <NewTaskForm {...newTaskProps} />
                            </Suspense>
                        </aside>

                        <button
                            type="button"
                            onClick={() => setIsDrawerOpen(true)}
                            aria-label="Añadir Tarea"
                            className="xl:hidden fixed bottom-6 right-6 size-14 bg-primary text-white rounded-full shadow-lg shadow-primary/40 flex items-center justify-center hover:bg-primary-hover hover:scale-105 transition-all z-40"
                        >
                            <Icon name="add" />
                        </button>

                        {isDrawerOpen && (
                            <div role="dialog" aria-modal="true" aria-label="Añadir Tarea" className="fixed inset-0 z-50 flex justify-end xl:hidden">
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
                                        <NewTaskForm {...newTaskProps} onCreated={closeDrawer} />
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

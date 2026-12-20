import { lazy, Suspense, useCallback, useEffect, useRef, useState, type MouseEvent } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useCensus } from '@/features/census/useCensus';
import { addDays, formatDateForDB } from '@/lib/dateUtils';
import { prefersReducedMotion } from '@/lib/spring';
import type { Ward } from '@/types/domain';
import { DateNavigator } from './DateNavigator';
import { HeaderBar } from './HeaderBar';
import { TabBar } from './SectionTabs';
import { useToday } from './useToday';
import type { Workspace } from './useWorkspace';

const loadNewTaskSheet = () => import('@/features/census/NewTaskSheet');
const NewTaskSheet = lazy(async () => ({ default: (await loadNewTaskSheet()).NewTaskSheet }));

/** Frame of a ward: top bar, the current screen, the tab bar of phones and the new-task sheet. */
export function WardWorkspace({ ward }: { ward: Ward }) {
    const [selectedDate, setSelectedDate] = useState(() => new Date());
    const [newTask, setNewTask] = useState<{ anchor: DOMRect; patientId?: string } | null>(null);
    const screenRef = useRef<HTMLDivElement>(null);
    const today = useToday();
    const day = formatDateForDB(selectedDate);
    const isToday = day === today;
    const census = useCensus(ward.id, day);
    const isCensusScreen = useLocation().pathname === '/';

    useEffect(() => {
        // Ready before the first tap. If it fails, opening the sheet tries again.
        loadNewTaskSheet().catch(() => undefined);
    }, []);

    const openNewTask = useCallback((anchor: DOMRect, patientId?: string) => setNewTask({ anchor, patientId }), []);

    const moveDate = (days: number) => {
        // iOS keeps the focus in the field: save what was typed under its own day.
        if (document.activeElement instanceof HTMLInputElement) document.activeElement.blur();
        setSelectedDate((date) => addDays(date, days));
        // The new day comes from the side it is on.
        const shift = prefersReducedMotion() ? 0 : Math.sign(days) * 14;
        screenRef.current?.animate(
            [{ opacity: 0, transform: `translateX(${shift}px)` }, { opacity: 1, transform: 'none' }],
            { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
        );
    };

    const workspace: Workspace = { ward, selectedDate, isToday, census, openNewTask };
    const addTask = isCensusScreen
        ? (event: MouseEvent<HTMLButtonElement>) => openNewTask(event.currentTarget.getBoundingClientRect())
        : undefined;

    return (
        <div className="group/frame relative h-dvh overflow-hidden">
            <div ref={screenRef} className="h-full">
                <Outlet context={workspace} />
            </div>

            <HeaderBar wardName={ward.name} onNewTask={addTask}>
                <DateNavigator date={selectedDate} today={today} onMove={moveDate} />
            </HeaderBar>
            <TabBar onNewTask={addTask} />

            {newTask && (
                <Suspense>
                    <NewTaskSheet
                        {...newTask}
                        patients={census.patients}
                        selectedDate={selectedDate}
                        isToday={isToday}
                        onCreate={census.actions.addTask}
                        onCorrectedToToday={() => setSelectedDate(new Date())}
                        onClose={() => setNewTask(null)}
                    />
                </Suspense>
            )}
        </div>
    );
}

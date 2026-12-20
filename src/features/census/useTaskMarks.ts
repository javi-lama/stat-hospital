import { useCallback, useEffect, useRef, useState } from 'react';
import type { PatientTask } from '@/types/domain';

/** Short-lived note that a task has just appeared or changed. */
export interface TaskMark {
    /** Different for each change, to restart the animation. */
    key: number;
    isNew: boolean;
    /** Made by a colleague. */
    isRemote: boolean;
}

/** Marks by bed and task. A bed without changes keeps the same reference, so its card does not render. */
export type TaskMarks = ReadonlyMap<string, ReadonlyMap<string, TaskMark>>;

/** A little longer than --animate-wash. */
const LIFETIME_MS = 2000;

const withMark = (marks: TaskMarks, { id, patientId }: PatientTask, mark: TaskMark): TaskMarks =>
    new Map(marks).set(patientId, new Map(marks.get(patientId)).set(id, mark));

const withoutMark = (marks: TaskMarks, { id, patientId }: PatientTask, mark: TaskMark): TaskMarks => {
    if (marks.get(patientId)?.get(id) !== mark) return marks; // a newer change has its own time
    const ofBed = new Map(marks.get(patientId));
    ofBed.delete(id);
    const next = new Map(marks);
    if (ofBed.size > 0) next.set(patientId, ofBed);
    else next.delete(patientId);
    return next;
};

export function useTaskMarks() {
    const [marks, setMarks] = useState<TaskMarks>(new Map());
    const lastKey = useRef(0);
    const timers = useRef(new Set<ReturnType<typeof setTimeout>>());

    const markTask = useCallback((task: PatientTask, kind: Omit<TaskMark, 'key'>) => {
        lastKey.current += 1;
        const mark = { ...kind, key: lastKey.current };
        setMarks((prev) => withMark(prev, task, mark));
        const timer = setTimeout(() => {
            timers.current.delete(timer);
            setMarks((prev) => withoutMark(prev, task, mark));
        }, LIFETIME_MS);
        timers.current.add(timer);
    }, []);

    useEffect(() => {
        const running = timers.current;
        return () => running.forEach(clearTimeout);
    }, []);

    return { marks, markTask };
}

import { describe, expect, it } from 'vitest';
import { makePatient, makeTask } from '@/test/factories';
import { applyPending, describeChange, patchPatient, patchTask, removeTask, setStep, upsertTask } from './censusReducers';

const DAY = '2026-12-19';
const threeSteps = [
    { label: 'Ordenado', value: true },
    { label: 'Hecho', value: true },
    { label: 'Revisado', value: false },
];
const census = () => [
    makePatient({ id: 'p1', tasks: [makeTask({ id: 't1', steps: threeSteps }), makeTask({ id: 't2' })] }),
    makePatient({ id: 'p2', bedNumber: '88', tasks: [makeTask({ id: 't3', patientId: 'p2' })] }),
];

describe('setStep', () => {
    it('completes a task only when every step is done, and reopens it', () => {
        const done = setStep(makeTask({ steps: threeSteps }), 2, true);
        expect(done.isCompleted).toBe(true);
        expect(setStep(done, 0, false).isCompleted).toBe(false);
    });

    it('does not mutate and ignores unknown or unchanged steps', () => {
        const task = makeTask({ steps: threeSteps });
        setStep(task, 2, true);
        expect(task.steps[2]!.value).toBe(false);
        expect(setStep(task, 9, true)).toBe(task);
        expect(setStep(task, 0, true)).toBe(task);
    });
});

describe('rollback of one step', () => {
    it('keeps changes made to other steps and tasks meanwhile', () => {
        let patients = patchTask(census(), 't1', (t) => setStep(t, 2, true)); // optimistic
        patients = patchTask(patients, 't1', (t) => setStep(t, 0, false)); // somebody else
        patients = patchTask(patients, 't2', (t) => ({ ...t, description: 'Editada' }));
        patients = patchTask(patients, 't1', (t) => setStep(t, 2, false)); // rollback

        expect(patients[0]!.tasks[0]!.steps.map((s) => s.value)).toEqual([false, true, false]);
        expect(patients[0]!.tasks[1]!.description).toBe('Editada');
    });
});

describe('applyPending', () => {
    it('overlays multiple unconfirmed steps over older server data', () => {
        const unchecked = threeSteps.map((s) => ({ ...s, value: false }));
        const pending = new Map([['t1', new Map([[0, true], [1, true], [2, true]])]]);
        const applied = applyPending(makeTask({ steps: unchecked }), pending);
        expect(applied.steps.map((s) => s.value)).toEqual([true, true, true]);
        expect(applied.isCompleted).toBe(true);
        expect(applyPending(makeTask({ id: 't9' }), pending).isCompleted).toBe(false);
    });
});

describe('upsertTask', () => {
    it('adds a task to its patient in creation order', () => {
        const older = makeTask({ id: 't0', createdAt: '2026-12-19T09:00:00Z' });
        const next = upsertTask(census(), older, DAY);
        expect(next[0]!.tasks.map((t) => t.id)).toEqual(['t0', 't1', 't2']);
    });

    it('ignores the echo of a change already on screen', () => {
        const patients = census();
        expect(upsertTask(patients, makeTask({ id: 't1', steps: threeSteps }), DAY)).toBe(patients);
    });

    it('changes only the card of the affected patient', () => {
        const patients = census();
        const next = upsertTask(patients, makeTask({ id: 't3', patientId: 'p2', description: 'Nueva' }), DAY);
        expect(next[0]).toBe(patients[0]);
        expect(next[1]!.tasks[0]!.description).toBe('Nueva');
    });

    it('removes the task from its previous bed if reassigned to another patient without touching unrelated beds', () => {
        const p3 = makePatient({ id: 'p3', bedNumber: '89' });
        const patients = [...census(), p3];
        const moved = makeTask({ id: 't1', patientId: 'p2', steps: threeSteps, createdAt: '2026-12-19T08:00:00Z' });

        const next = upsertTask(patients, moved, DAY);
        expect(next[0]!.tasks.map((t) => t.id)).toEqual(['t2']);
        expect(next[1]!.tasks.map((t) => t.id)).toEqual(['t1', 't3']);
        expect(next[2]).toBe(p3);
    });

    it('ignores tasks of other days and of unknown patients, and drops a task moved to another day', () => {
        const patients = census();
        expect(upsertTask(patients, makeTask({ id: 'x', dueDate: '2026-12-20' }), DAY)).toBe(patients);
        expect(upsertTask(patients, makeTask({ id: 'x', patientId: 'other-ward' }), DAY)).toBe(patients);
        expect(upsertTask(patients, makeTask({ id: 't1', dueDate: '2026-12-20' }), DAY)[0]!.tasks).toHaveLength(1);
    });
});

describe('describeChange', () => {
    it('tells a real change from an echo, and ignores other days and wards', () => {
        const patients = census();
        const same = patients[0]!.tasks[0]!;
        expect(describeChange(patients, { ...same }, DAY)).toBeNull();
        expect(describeChange(patients, setStep(same, 2, true), DAY)).toBe('changed');
        expect(describeChange(patients, makeTask({ id: 'new' }), DAY)).toBe('added');
        expect(describeChange(patients, makeTask({ id: 'new', dueDate: '2026-12-20' }), DAY)).toBeNull();
        expect(describeChange(patients, makeTask({ id: 'new', patientId: 'other-ward' }), DAY)).toBeNull();
    });
});

describe('removeTask and patchPatient', () => {
    it('return the exact same reference when nothing matches or when values did not change', () => {
        const patients = census();
        expect(removeTask(patients, 'nope')).toBe(patients);
        expect(patchPatient(patients, 'nope', { diagnosis: 'x' })).toBe(patients);
        expect(patchPatient(patients, 'p1', { diagnosis: 'NAC' })).toBe(patients);
        expect(removeTask(patients, 't3')[1]!.tasks).toEqual([]);
        expect(patchPatient(patients, 'p2', { diagnosis: 'ICC' })[1]!.diagnosis).toBe('ICC');
    });

    it('refuses to clobber a newer bed edit when rolling back an older failed request', () => {
        let patients = patchPatient(census(), 'p1', { diagnosis: 'NAC III' }); // request 1 optimistic
        patients = patchPatient(patients, 'p1', { diagnosis: 'NAC IV' }); // request 2 optimistic & saved
        const afterLateRollback = patchPatient(patients, 'p1', { diagnosis: 'NAC' }, { diagnosis: 'NAC III' });
        expect(afterLateRollback).toBe(patients);
        expect(afterLateRollback[0]!.diagnosis).toBe('NAC IV');
    });
});

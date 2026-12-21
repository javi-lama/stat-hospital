import { act } from 'react';
import { describe, expect, it } from 'vitest';
import { TASK_TYPES } from '@/types/domain';
import { makePatient, makeTask } from '@/test/factories';
import { renderHook } from '@/test/renderHook';
import vercelConfig from '../../../vercel.json';
import { filterCensusPatients, useCensusFilters } from './useCensusFilters';

describe('useCensusFilters', () => {
    it('returns null when inactive and filters across all 7 categories intersected with pending-only', async () => {
        const hook = await renderHook(() => useCensusFilters());
        expect(hook.current.matches).toBeNull();
        expect(hook.current.activeCount).toBe(0);

        await act(async () => {
            hook.current.toggleType('consult');
            hook.current.toggleType('supervision');
            hook.current.togglePendingOnly();
        });
        expect(hook.current.activeCount).toBe(3);

        const matches = hook.current.matches!;
        expect(matches(makeTask({ type: 'consult', isCompleted: false }))).toBe(true);
        expect(matches(makeTask({ type: 'supervision', isCompleted: false }))).toBe(true);
        expect(matches(makeTask({ type: 'consult', isCompleted: true }))).toBe(false);
        expect(matches(makeTask({ type: 'lab', isCompleted: false }))).toBe(false);

        // Every TaskType can be toggled on and off cleanly back to null.
        for (const t of TASK_TYPES) {
            await act(async () => {
                if (!hook.current.types.has(t)) hook.current.toggleType(t);
            });
        }
        expect(hook.current.types.size).toBe(7);

        for (const t of TASK_TYPES) {
            await act(async () => {
                hook.current.toggleType(t);
            });
        }
        await act(async () => {
            hook.current.togglePendingOnly();
        });
        expect(hook.current.matches).toBeNull();
        await hook.unmount();
    });

    it('filters beds by accent-insensitive diagnosis, task text, and discharge_ready status', async () => {
        const patients = [
            makePatient({
                id: 'p1',
                bedNumber: '87',
                diagnosis: 'Neumonía NAC III',
                status: 'discharge_ready',
                tasks: [makeTask({ id: 't1', description: 'Hemocultivo' })],
            }),
            makePatient({
                id: 'p2',
                bedNumber: '88',
                diagnosis: 'ICC',
                tasks: [
                    makeTask({ id: 't2', description: 'Ecocardiograma' }),
                    makeTask({ id: 't3', description: 'Control potasio' }),
                ],
            }),
        ];

        const hook = await renderHook(() => useCensusFilters());

        await act(async () => {
            hook.current.setQuery('neumonia');
        });
        expect(filterCensusPatients(patients, hook.current).map((e) => e.patient.id)).toEqual(['p1']);

        await act(async () => {
            hook.current.setQuery('ecocardio');
        });
        const taskMatches = filterCensusPatients(patients, hook.current);
        expect(taskMatches.map((e) => e.patient.id)).toEqual(['p2']);
        expect(patients[1]!.tasks.filter(taskMatches[0]!.taskFilter!).map((t) => t.id)).toEqual(['t2']);

        await act(async () => {
            hook.current.clear();
            hook.current.toggleDischargeOnly();
        });
        expect(filterCensusPatients(patients, hook.current).map((e) => e.patient.id)).toEqual(['p1']);

        await hook.unmount();
    });
});

describe('Vercel & PWA SPA rewrite boundaries', () => {
    it('rewrites client routes to /index.html while leaving assets, sw.js and root files untouched', () => {
        const source = vercelConfig.rewrites[0]!.source;
        const pattern = new RegExp(`^${source}$`);

        // SPA routes -> must rewrite to /index.html
        for (const route of ['/', '/login', '/evos', '/ward/123']) {
            expect(pattern.test(route), `${route} should rewrite to index.html`).toBe(true);
        }

        // Static files, SW, manifest, and missing hashed chunks -> must NOT rewrite to /index.html
        for (const asset of [
            '/sw.js',
            '/workbox-af8685ab.js',
            '/manifest.webmanifest',
            '/logo.svg',
            '/icon-192.png',
            '/favicon.ico',
            '/assets/index-CMrC7xmN.js',
            '/assets/does-not-exist.js',
        ]) {
            expect(pattern.test(asset), `${asset} must NOT rewrite to index.html`).toBe(false);
        }
    });
});

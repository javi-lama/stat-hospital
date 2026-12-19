import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { WardDayGate } from '@/features/WardDayGate';
import { TrackingStatCard } from '@/features/evos-bh/TrackingStatCard';
import { makePatient, makeTask } from '@/test/factories';
import { AuthShell } from '@/ui/AuthShell';
import { InlineEditableText } from '@/ui/InlineEditableText';
import { CensusStatsGrid } from './CensusStatsGrid';
import { NewTaskForm } from './NewTaskForm';
import { TaskRow } from './TaskRow';
import type { CensusActions } from './useCensus';

const noopActions: CensusActions = {
    toggleStep: vi.fn(),
    addTask: vi.fn(),
    editTask: vi.fn(),
    removeTask: vi.fn(),
    clearTasks: vi.fn(),
    importPending: vi.fn(),
    patchBed: vi.fn(),
    addBed: vi.fn(),
    removeBed: vi.fn(),
};

describe('UI clinical regressions (SSR markup & sizing invariants)', () => {
    it('sizes the checked step icon to 12px so it never overflows the 16px (size-4) checkbox', () => {
        const checkedTask = makeTask({
            isCompleted: true,
            steps: [{ label: 'Ordenado', value: true }, { label: 'Hecho', value: false }],
        });
        const html = renderToStaticMarkup(
            createElement(TaskRow, { task: checkedTask, actions: noopActions, isConfigMode: false }),
        );

        expect(html).toContain('role="checkbox"');
        expect(html).toContain('aria-checked="true"');
        expect(html).toContain('aria-checked="false"');
        expect(html).toContain('style="font-size:12px"');
        expect(html).toContain('>check<');
    });

    it('uses compact explicit icon sizes in InlineEditableText, CensusStatsGrid and AuthShell', () => {
        const editable = renderToStaticMarkup(
            createElement(InlineEditableText, {
                value: 'Neumonía',
                label: 'Diagnóstico',
                onSave: () => undefined,
                isAlwaysEditing: false,
            }),
        );
        expect(editable).toContain('style="font-size:16px"');

        const stats = renderToStaticMarkup(createElement(CensusStatsGrid, { patients: [makePatient()] }));
        expect(stats).toContain('style="font-size:20px"');

        const shell = renderToStaticMarkup(createElement(AuthShell, null, 'login'));
        expect(shell).toContain('style="font-size:16px"');
    });

    it('renders offline and failed banners in WardDayGate once initial data is on screen', () => {
        const html = renderToStaticMarkup(
            createElement(WardDayGate, {
                isLoaded: true,
                hasFailed: true,
                connection: 'offline',
                onReload: async () => undefined,
                loadingText: 'Cargando...',
                children: 'contenido',
            }),
        );
        expect(html).toContain('No se pudo actualizar: estás viendo los últimos datos recibidos.');
        expect(html).toContain('Sin conexión en vivo: los cambios de otros dispositivos pueden faltar.');
    });

    it('renders compact mobile ring (48px) in TrackingStatCard and amber date banner in NewTaskForm', () => {
        const card = renderToStaticMarkup(
            createElement(TrackingStatCard, {
                name: 'Evoluciones',
                title: '% Evoluciones Listas',
                doneLabel: 'Listas',
                icon: 'assignment',
                done: 3,
                total: 6,
            }),
        );
        expect(card).toContain('width:48px;height:48px');
        expect(card).toContain('50%');

        const yesterday = new Date(2026, 11, 18, 12, 0);
        const form = renderToStaticMarkup(
            createElement(NewTaskForm, {
                patients: [makePatient({ id: 'p1', bedNumber: '87', diagnosis: 'NAC' })],
                selectedDate: yesterday,
                isToday: false,
                onCreate: async () => true,
            }),
        );
        expect(form).toContain('Creando para:');
        expect(form).toContain('Guardar 18 dic');
        expect(form).toContain('Cancelar');
    });
});

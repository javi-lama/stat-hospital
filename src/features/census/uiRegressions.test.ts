import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { WardDayGate } from '@/features/WardDayGate';
import { TrackingStatCard } from '@/features/evos-bh/TrackingStatCard';
import { makePatient, makeTask } from '@/test/factories';
import { InlineEditableText } from '@/ui/InlineEditableText';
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

describe('UI clinical regressions (SSR markup)', () => {
    it('names every step of a task for screen readers and says in words what is missing', () => {
        const task = makeTask({
            steps: [
                { label: 'Ordenado', value: true },
                { label: 'Hecho', value: false },
                { label: 'Revisado', value: false },
            ],
        });
        const html = renderToStaticMarkup(
            createElement(TaskRow, { task, bedNumber: '87', actions: noopActions }),
        );

        expect(html.match(/role="checkbox"/g)).toHaveLength(3);
        expect(html.match(/aria-checked="true"/g)).toHaveLength(1);
        expect(html).toContain(`aria-label="Ordenado: ${task.description}"`);
        expect(html).toContain('Ordenado, falta hacer');
    });

    it('gives the edit and save controls of InlineEditableText a name', () => {
        const props = { value: 'Neumonía', label: 'Diagnóstico', onSave: () => undefined };
        expect(renderToStaticMarkup(createElement(InlineEditableText, { ...props, isAlwaysEditing: false }))).toContain('Diagnóstico');
        expect(renderToStaticMarkup(createElement(InlineEditableText, { ...props, isAlwaysEditing: true })))
            .toContain('aria-label="Diagnóstico"');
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

    it('renders the progress ring of TrackingStatCard', () => {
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

    });

    it('never saves a task on another day without saying so', () => {
        const props = {
            patients: [makePatient({ id: 'p1', bedNumber: '87', diagnosis: 'NAC' })],
            onCreate: async () => true,
        };
        const otherDay = renderToStaticMarkup(
            createElement(NewTaskForm, { ...props, selectedDate: new Date(2026, 11, 18, 12, 0), isToday: false }),
        );
        expect(otherDay).toContain('Se guardará en');
        expect(otherDay).toContain('Crear para hoy');
        expect(otherDay).toContain('Guardar 18 dic');
        expect(otherDay).not.toContain('type="submit"');

        const today = renderToStaticMarkup(
            createElement(NewTaskForm, { ...props, selectedDate: new Date(), isToday: true }),
        );
        expect(today).toContain('Crear tarea');
        expect(today).not.toContain('Se guardará en');
    });
});

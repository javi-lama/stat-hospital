import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { WardDayGate } from '@/features/WardDayGate';
import { TrackingStat } from '@/features/evos-bh/TrackingStat';
import { DateNavigator } from '@/layout/DateNavigator';
import { parseTaskLines } from '@/lib/taskMeta';
import { makePatient, makeTask } from '@/test/factories';
import { InlineEditableText } from '@/ui/InlineEditableText';
import { Sheet } from '@/ui/Sheet';
import { EditTaskForm } from './EditTaskSheet';
import { NewTaskForm } from './NewTaskForm';
import { PatientCard } from './PatientCard';
import { TaskRow } from './TaskRow';
import type { CensusActions } from './useCensus';

const noopActions: CensusActions = {
    toggleStep: vi.fn(),
    addTask: vi.fn(),
    addTasks: vi.fn(),
    editTask: vi.fn(),
    removeTask: vi.fn(),
    clearTasks: vi.fn(),
    importPending: vi.fn(),
    patchBed: vi.fn(),
    addBed: vi.fn(),
    removeBed: vi.fn(),
    toggleDischargeReady: vi.fn(),
    dischargeBed: vi.fn(),
    moveBed: vi.fn(),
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

    it('says the progress of EVOS y BH without relying on the ring', () => {
        const html = renderToStaticMarkup(createElement(TrackingStat, { name: 'Evoluciones', done: 3, total: 6 }));
        expect(html).toContain('aria-label="Evoluciones: 50%"');
        expect(html).toContain('3 de 6');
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

    it('keeps top clearance inside Sheet scroll body so focus outlines never clip', () => {
        const anchor = { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 } as DOMRect;
        const html = renderToStaticMarkup(
            createElement(Sheet, { title: 'Editar tarea', anchor, onClose: () => undefined, children: createElement('textarea') }),
        );
        expect(html).toContain('overflow-y-auto');
        expect(html).toContain('pt-1.5');
    });

    it('renders category, workflow, bed, date, and postpone controls in EditTaskForm', () => {
        const today = new Date();
        const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
        const html = renderToStaticMarkup(
            createElement(EditTaskForm, {
                task: makeTask({ id: 't1', patientId: 'p1', description: 'Hemocultivo', dueDate: todayStr }),
                patients: [makePatient({ id: 'p1', bedNumber: '1' }), makePatient({ id: 'p2', bedNumber: '2' })],
                onSave: async () => true,
                onDelete: () => undefined,
            }),
        );
        expect(html).toContain('Categoría');
        expect(html).toContain('Seguimiento');
        expect(html).toContain('Cama 1');
        expect(html).toContain('Cama 2');
        expect(html).toContain('Pasar a mañana');
        expect(html).toContain('type="date"');

        const otherDayHtml = renderToStaticMarkup(
            createElement(EditTaskForm, {
                task: makeTask({ id: 't1', patientId: 'p1', description: 'Hemocultivo', dueDate: '2026-01-15' }),
                patients: [makePatient({ id: 'p1', bedNumber: '1' })],
                onSave: async () => true,
                onDelete: () => undefined,
            }),
        );
        expect(otherDayHtml).toContain('+1 día');
    });

    it('renders Posible alta badge on discharge_ready beds and Volver a hoy button when not on today', () => {
        const cardHtml = renderToStaticMarkup(
            createElement(PatientCard, {
                patient: makePatient({ bedNumber: 'OBSERVACION-12B', status: 'discharge_ready' }),
                actions: noopActions,
                matches: null,
                isConfigMode: false,
                onAddTask: () => undefined,
            }),
        );
        expect(cardHtml).toContain('Posible alta');
        expect(cardHtml).toContain('bg-discharge-soft');
        expect(cardHtml).toContain('text-discharge');
        expect(cardHtml).toContain('justify-between');
        expect(cardHtml).toContain('items-center');
        expect(cardHtml).toContain('OBSERVACION-12B');
        expect(cardHtml).not.toContain('truncate text-[23px]');

        const otherDayNav = renderToStaticMarkup(
            createElement(DateNavigator, {
                date: new Date(2026, 11, 19, 12, 0),
                today: '2026-12-20',
                onMove: () => undefined,
                onToday: () => undefined,
            }),
        );
        expect(otherDayNav).toContain('Volver a hoy');

        const todayNav = renderToStaticMarkup(
            createElement(DateNavigator, {
                date: new Date(2026, 11, 20, 12, 0),
                today: '2026-12-20',
                onMove: () => undefined,
                onToday: () => undefined,
            }),
        );
        expect(todayNav).not.toContain('Volver a hoy');
    });

    it('parses multi-line task lists cleanly and strips list markers', () => {
        expect(parseTaskLines('  - Hemograma\n* Rx de tórax\n\n• AGA y electrolitos  ')).toEqual([
            'Hemograma',
            'Rx de tórax',
            'AGA y electrolitos',
        ]);
    });
});

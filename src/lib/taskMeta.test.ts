import { describe, expect, it } from 'vitest';
import { buildInitialSteps, parseSteps, taskStatusText } from './taskMeta';

describe('parseSteps', () => {
    it.each([null, undefined, [], 'x', {}])('gives %j a single step that mirrors completion', (raw) => {
        expect(parseSteps(raw, false)).toEqual([{ label: 'Hecho', value: false }]);
        expect(parseSteps(raw, true)).toEqual([{ label: 'Hecho', value: true }]);
    });

    it('translates labels saved by earlier versions and keeps the rest', () => {
        expect(parseSteps([{ label: 'Ordered', value: true }, { label: 'Otro', value: false }], false))
            .toEqual([{ label: 'Ordenado', value: true }, { label: 'Otro', value: false }]);
    });
});

describe('buildInitialSteps', () => {
    it('returns fresh, unchecked steps every time', () => {
        const first = buildInitialSteps('clinical');
        first[0]!.value = true;
        expect(buildInitialSteps('clinical').map((s) => s.value)).toEqual([false, false, false]);
        expect(buildInitialSteps('admin')).toHaveLength(1);
    });
});

describe('taskStatusText', () => {
    const clinical = (...values: boolean[]) => buildInitialSteps('clinical').map((step, i) => ({ ...step, value: values[i] ?? false }));

    it('names the first step that is missing', () => {
        expect(taskStatusText(clinical())).toBe('Falta ordenar');
        expect(taskStatusText(clinical(true))).toBe('Ordenado, falta hacer');
        expect(taskStatusText(clinical(true, true))).toBe('Hecho, falta revisar');
        expect(taskStatusText(clinical(true, true, true))).toBe('Completa');
        expect(taskStatusText(clinical(false, true, true))).toBe('Falta ordenar');
    });

    it('copes with one step, and with steps it does not know', () => {
        expect(taskStatusText([{ label: 'Hecho', value: false }])).toBe('Pendiente');
        expect(taskStatusText([{ label: 'Pedido', value: true }, { label: 'Recogido', value: false }])).toBe('Falta: Recogido');
    });
});

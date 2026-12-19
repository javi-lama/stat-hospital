import { describe, expect, it } from 'vitest';
import { buildInitialSteps, parseSteps } from './taskMeta';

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

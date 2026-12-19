import { describe, expect, it } from 'vitest';
import { addDays, formatDateForDB, formatDateForUI } from './dateUtils';

describe('formatDateForDB', () => {
    it.each([
        ['2026-12-19T18:59:00-05:00', '2026-12-19'],
        ['2026-12-19T19:00:00-05:00', '2026-12-19'], // already 2026-12-20 in UTC
        ['2026-12-19T23:59:59-05:00', '2026-12-19'],
        ['2026-12-20T00:00:00-05:00', '2026-12-20'],
        ['2026-12-31T23:30:00-05:00', '2026-12-31'],
    ])('%s belongs to %s', (instant, day) => {
        expect(formatDateForDB(new Date(instant))).toBe(day);
    });
});

describe('addDays', () => {
    it('crosses months and years without mutating its input', () => {
        const date = new Date(2026, 11, 31, 22);
        expect(formatDateForDB(addDays(date, 1))).toBe('2027-01-01');
        expect(formatDateForDB(addDays(new Date(2026, 2, 1), -1))).toBe('2026-02-28');
        expect(formatDateForDB(date)).toBe('2026-12-31');
    });
});

describe('formatDateForUI', () => {
    it('says "Hoy" only for the given day', () => {
        const night = new Date(2026, 11, 19, 23, 30);
        expect(formatDateForUI(night, '2026-12-19')).toBe('Hoy, 19 dic');
        expect(formatDateForUI(night, '2026-12-20')).toBe('sáb, 19 dic');
    });
});

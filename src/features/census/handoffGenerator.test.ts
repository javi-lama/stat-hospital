import { describe, expect, it } from 'vitest';
import { mapTaskRow } from '@/services/tasks';
import { makePatient, makeTask } from '@/test/factories';
import type { DailyTracking } from '@/types/domain';
import { generateHandoffText } from './handoffGenerator';

const done = { label: 'Hecho', value: true };
const todo = { label: 'Hecho', value: false };

describe('generateHandoffText', () => {
    const patients = [
        makePatient({
            bedNumber: '87',
            diagnosis: 'NAC III',
            status: 'discharge_ready',
            tasks: [
                makeTask({ id: 'a', type: 'procedure', description: 'Curación', steps: [todo] }),
                makeTask({ id: 'b', type: 'lab', description: 'PCR', steps: [done, todo] }),
                makeTask({ id: 'c', type: 'lab', description: 'Listo', steps: [done], isCompleted: true }),
            ],
        }),
        makePatient({ id: 'p2', bedNumber: '88' }),
    ];

    it('lists only pending tasks, by priority, skipping finished beds', () => {
        expect(generateHandoffText(patients, 'missing')).toBe(
            '*CAMA 87 – Tareas que faltan:*\n- 🧪 PCR ✅⬜️\n- 🩹 Curación ⬜️',
        );
    });

    it('lists every bed and task in full mode', () => {
        expect(generateHandoffText(patients, 'all')).toBe(
            '*CAMA 87 – 50% completado*\n- 🧪 PCR ✅⬜️\n- 🧪 Listo ✅\n- 🩹 Curación ⬜️\n\n*CAMA 88 – 100% completado*',
        );
    });

    it('never hides a pending task that was stored without steps', () => {
        const task = mapTaskRow({
            id: 't', patient_id: 'p1', description: 'Sin pasos', type: 'admin', is_completed: false,
            steps: [], due_date: '2026-12-19', created_at: '2026-12-19T10:00:00Z', deleted_at: null,
        });
        expect(generateHandoffText([makePatient({ tasks: [task] })], 'missing')).toContain('Sin pasos');
    });

    it('returns an empty string in missing mode when every task is already completed or census is empty', () => {
        const allDone = [
            makePatient({
                bedNumber: '87',
                tasks: [makeTask({ isCompleted: true, steps: [done, done, done] })],
            }),
        ];
        expect(generateHandoffText(allDone, 'missing')).toBe('');
        expect(generateHandoffText([], 'all')).toBe('');
    });

    it('includes ward header, diagnosis, discharge tag, and EVOS/BH status when requested', () => {
        const tracking = new Map<string, DailyTracking>([
            ['p1', { bhDone: true, evosDone: false, assignedMd: 'Dra. Sol' }],
        ]);

        const missingReport = generateHandoffText(patients, 'missing', {
            wardName: 'Medicina Interna',
            dateLabel: 'Hoy, 20 dic',
            includeDiagnosis: true,
            tracking,
        });
        expect(missingReport).toBe([
            '*ENTREGA MEDICINA INTERNA – Hoy, 20 dic*',
            '',
            '*CAMA 87 (NAC III) [Posible alta] – Tareas que faltan:*',
            '- 🧪 PCR ✅⬜️',
            '- 🩹 Curación ⬜️',
            '- 📋 Falta Evolución',
            '',
            '*CAMA 88 (NAC) – Pendientes:*',
            '- 💧 Falta Balance Hídrico',
            '- 📋 Falta Evolución',
        ].join('\n'));

        const fullReport = generateHandoffText(patients, 'all', {
            wardName: 'Medicina Interna',
            includeDiagnosis: true,
            tracking,
        });
        expect(fullReport).toContain('- 💧 Balance: ✅ · Evolución: ⬜️ (Dra. Sol)');
        expect(fullReport).toContain('*CAMA 88 (NAC) – 100% completado*\n- 💧 Balance: ⬜️ · Evolución: ⬜️');
    });
});

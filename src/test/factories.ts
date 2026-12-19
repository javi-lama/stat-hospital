import type { CensusPatient, PatientTask } from '@/types/domain';

export const makeTask = (overrides: Partial<PatientTask> = {}): PatientTask => ({
    id: 't1',
    patientId: 'p1',
    description: 'Hemograma',
    type: 'lab',
    isCompleted: false,
    steps: [{ label: 'Hecho', value: false }],
    createdAt: '2026-12-19T10:00:00Z',
    dueDate: '2026-12-19',
    ...overrides,
});

export const makePatient = (overrides: Partial<CensusPatient> = {}): CensusPatient => ({
    id: 'p1',
    bedNumber: '87',
    diagnosis: 'NAC',
    status: 'stable',
    tasks: [],
    ...overrides,
});

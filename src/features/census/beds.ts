import type { CensusPatient } from '@/types/domain';

export const MAX_BEDS = 30;
const FIRST_BED = 87;

/** Number after the highest one in use. Beds without a number, such as "UCI-1", do not count. */
export const nextBedNumber = (patients: Pick<CensusPatient, 'bedNumber'>[]): string => {
    const numbers = patients.map(({ bedNumber }) => Number.parseInt(bedNumber, 10)).filter(Number.isFinite);
    return String(Math.max(FIRST_BED - 1, ...numbers) + 1);
};

import { expect, it } from 'vitest';
import { nextBedNumber } from './beds';

const beds = (...numbers: string[]) => numbers.map((bedNumber) => ({ bedNumber }));

it.each([
    [beds(), '87'],
    [beds('87', '100', '88'), '101'],
    [beds('UCI-1'), '87'],
    [beds('88', 'UCI-1'), '89'],
    [beds('087', '88-B'), '89'],
    [beds('1', '2'), '87'],
])('nextBedNumber(%j) is %s', (patients, expected) => {
    expect(nextBedNumber(patients)).toBe(expected);
});

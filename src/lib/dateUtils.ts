// Clinical days are calendar days in local time. Never derive them from toISOString():
// in Lima (UTC-5) that is already tomorrow from 19:00 on.

/** YYYY-MM-DD in local time. */
export const formatDateForDB = (date: Date): string => {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
};

export const addDays = (date: Date, days: number): Date => {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
};

/** Parses YYYY-MM-DD into a local calendar Date without UTC shift. */
export const parseLocalDate = (ymd: string): Date => {
    const [y = 1970, m = 1, d = 1] = ymd.split('-').map(Number);
    return new Date(y, m - 1, d, 12, 0, 0);
};

/** "19 dic" */
export const formatDayMonth = (date: Date): string =>
    date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });

/** "Hoy, 19 dic" or "vie, 18 dic" */
export const formatDateForUI = (date: Date, today: string = formatDateForDB(new Date())): string => {
    const prefix = formatDateForDB(date) === today
        ? 'Hoy'
        : date.toLocaleDateString('es-ES', { weekday: 'short' });
    return `${prefix}, ${formatDayMonth(date)}`;
};

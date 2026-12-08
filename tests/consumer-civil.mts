import { parseCivilDate, formatCivilDate, shiftCivilDate, startOfCivilWeek } from '@palmui/date-picker/civil';
const date: Date = parseCivilDate('2026-07-14')!;
const next: Date = shiftCivilDate(date, 1);
const formatted: string = formatCivilDate(startOfCivilWeek(next));
void formatted;
// @ts-expect-error Day shifts must be numeric.
shiftCivilDate(date, '1');

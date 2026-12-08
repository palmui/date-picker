/** Civil calendar dates are local calendar values, not UTC instants. */
const DAY_MS = 86_400_000;
const CYCLE_DAYS = 146_097; // Gregorian calendar repeats every 400 years.

/** UTC is only a nominal calendar arithmetic carrier, never the selected instant. */
function civilOrdinal(year: number, month: number, day: number): number {
  const cycle = Math.floor(year / 400);
  const nominal = new Date(0);
  nominal.setUTCFullYear(year - cycle * 400, month, day);
  return nominal.getTime() / DAY_MS + cycle * CYCLE_DAYS;
}

function civilParts(ordinal: number): readonly [number, number, number] {
  if (!Number.isSafeInteger(ordinal) || Math.abs(ordinal) > 100_000_001)
    throw new RangeError('Civil day shift outside date range');
  const cycle = Math.floor(ordinal / CYCLE_DAYS);
  const nominal = new Date((ordinal - cycle * CYCLE_DAYS) * DAY_MS);
  return [nominal.getUTCFullYear() + cycle * 400, nominal.getUTCMonth(), nominal.getUTCDate()];
}

function matches(date: Date, year: number, month: number, day: number): boolean {
  return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day;
}

function localCivilDate(year: number, month: number, day: number, preferred: Date): Date | undefined {
  const next = new Date(preferred);
  next.setFullYear(year, month, day);
  if (matches(next, year, month, day)) return next;
  // A local time may be skipped even if the civil day exists. Search for
  // a representable minute only when the preferred time crossed a date boundary.
  for (let minute = 0; minute < 1440; minute++) {
    const candidate = new Date(0);
    candidate.setHours(Math.floor(minute / 60), minute % 60, 0, 0);
    candidate.setFullYear(year, month, day);
    if (matches(candidate, year, month, day)) return candidate;
  }
}

export function parseCivilDate(value: string | null | undefined): Date | undefined {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return;
  const [year, month, day] = value.split('-').map(Number) as [number, number, number];
  const nominal = new Date(0);
  nominal.setUTCFullYear(year, month - 1, day);
  if (nominal.getUTCFullYear() !== year || nominal.getUTCMonth() !== month - 1 || nominal.getUTCDate() !== day) return;
  const preferred = new Date(0);
  preferred.setHours(12, 0, 0, 0);
  return localCivilDate(year, month - 1, day, preferred);
}

export function formatCivilDate(date: Date): string {
  const year = date.getFullYear();
  if (!Number.isFinite(date.getTime()) || year < 0 || year > 9999)
    throw new RangeError('Civil date must be a valid four-digit calendar year');
  return String(year).padStart(4, '0') + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
}

export function shiftCivilDate(date: Date, days: number): Date {
  if (!Number.isSafeInteger(days) || !Number.isFinite(date.getTime())) throw new RangeError('Invalid civil day shift');
  if (days === 0) return new Date(date);
  const ordinal = civilOrdinal(date.getFullYear(), date.getMonth(), date.getDate()) + days;
  const [year, month, day] = civilParts(ordinal);
  const next = localCivilDate(year, month, day, date);
  if (!next) throw new RangeError('Target civil day is not representable in the local timezone');
  return next;
}

export function normalizeWeekStart(value: number = 1): number {
  return Number.isInteger(value) && value >= 0 && value <= 6 ? value : 1;
}

export function startOfCivilWeek(date: Date, weekStartsOn = 1): Date {
  return shiftCivilDate(date, -((date.getDay() - normalizeWeekStart(weekStartsOn) + 7) % 7));
}

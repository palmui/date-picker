import { civilDayNumber, civilDayParts, dayInterval, shiftCalendarMonth, isValidDate } from '@shelamkoff/date-picker/core';
import type { CalendarRange } from '@shelamkoff/date-picker';
import type { DateRangePreset } from './types.js';

/** Presets describe nominal inclusive civil intervals, never elapsed 24-hour spans. */
export function defaultDateRangePresets(russian: boolean): DateRangePreset[] {
  const empty = (): CalendarRange => ({ start: null, end: null });
  const ordinal = (date: Date) => civilDayNumber(date.getFullYear(), date.getMonth() + 1, date.getDate());
  const local = (n: number) => {
    const { year, month, day } = civilDayParts(n);
    return dayInterval(year, month, day, false)?.[0] ?? null;
  };
  function interval(first: number, last: number): CalendarRange {
    const start = local(first), end = local(last);
    // A missing endpoint cannot be silently replaced by an adjacent date.
    // The selection controller additionally validates all interior days.
    return start && end ? { start, end } : empty();
  }
  function preset(label: string, russianLabel: string, value: (today: Date) => CalendarRange): DateRangePreset {
    return { label: russian ? russianLabel : label, value: today => isValidDate(today) ? value(today) : empty() };
  }
  function relativeDays(today: Date, days: number) {
    const last = ordinal(today);
    return interval(last - days + 1, last);
  }
  function relativeMonths(today: Date, months: number, quarter = false) {
    const year = today.getFullYear(), month = today.getMonth() + 1;
    const anchorMonth = quarter ? Math.floor((month - 1) / 3) * 3 + 1 : month;
    const anchor = civilDayNumber(year, anchorMonth, 1);
    const start = shiftCalendarMonth(year, anchorMonth, -months);
    return interval(civilDayNumber(start.year, start.month, 1), months ? anchor - 1 : ordinal(today));
  }
  return [
    preset('Last 7 days', 'Последние 7 дней', date => relativeDays(date, 7)),
    preset('Last 30 days', 'Последние 30 дней', date => relativeDays(date, 30)),
    preset('This month', 'Этот месяц', date => relativeMonths(date, 0)),
    preset('Last month', 'Прошлый месяц', date => relativeMonths(date, 1)),
    preset('This quarter', 'Этот квартал', date => relativeMonths(date, 0, true)),
    preset('Last quarter', 'Прошлый квартал', date => relativeMonths(date, 3, true)),
    preset('This year', 'Этот год', date => interval(civilDayNumber(date.getFullYear(), 1, 1), ordinal(date))),
  ];
}

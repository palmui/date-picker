import type { DateRangePreset } from './types.js'

export function defaultDateRangePresets(russian: boolean): DateRangePreset[] {
  function preset(label: string, russianLabel: string, value: DateRangePreset['value']): DateRangePreset {
    return { label: russian ? russianLabel : label, value }
  }
  function relativeDays(today: Date, days: number) {
    const start = new Date(today)
    start.setDate(start.getDate() - days + 1)
    return { start, end: new Date(today) }
  }
  function relativeMonths(today: Date, months: number, quarter = false) {
    const end = new Date(today)
    end.setDate(1)
    if (quarter) end.setMonth(Math.floor(end.getMonth() / 3) * 3)
    const start = new Date(end)
    start.setMonth(start.getMonth() - months)
    if (months) end.setDate(0)
    return { start, end: months ? end : new Date(today) }
  }
  return [
    preset('Last 7 days', 'Последние 7 дней', date => relativeDays(date, 7)),
    preset('Last 30 days', 'Последние 30 дней', date => relativeDays(date, 30)),
    preset('This month', 'Этот месяц', date => relativeMonths(date, 0)),
    preset('Last month', 'Прошлый месяц', date => relativeMonths(date, 1)),
    preset('This quarter', 'Этот квартал', date => relativeMonths(date, 0, true)),
    preset('Last quarter', 'Прошлый квартал', date => relativeMonths(date, 3, true)),
    preset('This year', 'Этот год', date => {
      const start = new Date(date)
      start.setMonth(0, 1)
      return { start, end: new Date(date) }
    }),
  ]
}

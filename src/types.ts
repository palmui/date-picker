import type { CalendarDatePickerOptions, CalendarRange, CalendarSelectionMode, DatePickerWidgetOptions, PeriodPickerConfiguration, TimePickerOptions as TimePickerWidgetOptions, DateFieldFormat } from '@shelamkoff/date-picker'
export type PickerAppearance = 'subtle' | 'filled' | 'transparent' | 'transparent-strong' | 'borderless' | 'borderless-raised';
export type PickerFieldSize = 'sm' | 'md' | 'lg';

export interface DateRangePreset {
  label: string
  value: CalendarRange | ((today: Date) => CalendarRange)
}

interface RangeOptions {
  months?: 1 | 2 | undefined
  presets?: boolean | readonly DateRangePreset[] | undefined
  confirm?: boolean | undefined
}

export type CalendarPickerOptions = Omit<CalendarDatePickerOptions, 'value' | 'onChange'> & RangeOptions
export type DateTimePickerOptions = Omit<DatePickerWidgetOptions, 'value' | 'onChange' | 'timeOnly' | 'precision'>
  & Omit<CalendarPickerOptions, 'formatValue' | 'mode' | keyof DatePickerWidgetOptions>
  & { view?: 'wheel' | 'calendar' }
export type DatePickerOptions<Mode extends CalendarSelectionMode = 'single'> = DateTimePickerOptions & { mode?: Mode }
export type DatePickerValue<Mode extends CalendarSelectionMode = 'single'> =
  Mode extends 'range' ? CalendarRange : Mode extends 'multiple' ? readonly Date[] : Date | null
export type TimePickerOptions = Omit<TimePickerWidgetOptions, 'value' | 'onChange'>
export type PeriodPickerOptions = Omit<PeriodPickerConfiguration, 'value' | 'onChange'> & { inline?: boolean }

export interface PickerFieldProps {
  name?: string | undefined
  form?: string | undefined
  label?: string | undefined
  appearance?: PickerAppearance | undefined
  size?: PickerFieldSize | undefined
  radius?: 'soft' | 'sharp' | 'smooth' | 'rounded' | undefined
}

export interface DatePickerProps<Mode extends CalendarSelectionMode = 'single'> extends PickerFieldProps {
  format?: DateFieldFormat | undefined
  options?: DatePickerOptions<Mode> | undefined
}
export interface DateTimePickerProps extends PickerFieldProps {
  format?: DateFieldFormat | undefined
  options?: DateTimePickerOptions | undefined
}

export interface CalendarDatePickerProps extends PickerFieldProps {
  format?: DateFieldFormat | undefined
  options?: CalendarPickerOptions | undefined
  id?: string | undefined
  ariaLabel?: string | undefined
  ariaLabelledby?: string | undefined
  describedBy?: string | undefined
  invalid?: boolean | undefined
  align?: 'start' | 'end' | undefined
}

export interface TimePickerProps extends PickerFieldProps { options?: TimePickerOptions }
export interface PeriodPickerProps extends PickerFieldProps { options?: PeriodPickerOptions }

import { parseCivilDate, formatCivilDate } from '@palmui/date-picker/civil';
import { definedPickerOptions, mountDatePickerField, resolveDatePickerFieldPresentation, type DatePickerValue, type DatePickerProps, type NativeDatePickerFieldOptions } from '@palmui/date-picker';
declare const host: HTMLElement;
const start = parseCivilDate('2026-07-14')!;
const value: DatePickerValue<'range'> = { start, end: start };
const props: DatePickerProps<'range'> = { options: { mode: 'range', view: 'calendar', rangeValidationBudget: 366 } };
const options: NativeDatePickerFieldOptions = { ...props, value, onChange(selected, reason) { void selected; void reason; } };
const binding = mountDatePickerField(host, options);
binding.update({ value });
binding.flushFormReset();
binding.destroy();
resolveDatePickerFieldPresentation(options);
formatCivilDate(start);

declare const source: {
  step: number | undefined;
  disabled: boolean | undefined;
  nullable: null | undefined;
  optional?: string;
  alwaysMissing: undefined;
  readonly count: number;
  zero: 0;
  enabled: false;
  empty: null;
};
const clean = definedPickerOptions(source);
// @ts-expect-error a required input key can still be omitted
clean.step.toFixed(0);
// @ts-expect-error possibly omitted boolean must not be guaranteed present
const disabled: boolean = clean.disabled;
// @ts-expect-error an optional input key is not guaranteed present
clean.optional.toUpperCase();
// @ts-expect-error a nullable input can be omitted
const nullable: null = clean.nullable;
// @ts-expect-error the result omits undefined rather than storing it
clean.step = undefined;

const maybeStep: number | undefined = clean.step;
const missing: undefined = clean.alwaysMissing;
const count: number = clean.count;
const zero: 0 = clean.zero;
const enabled: false = clean.enabled;
const empty: null = clean.empty;
// @ts-expect-error input readonly modifier is preserved
clean.count = 1;
if ('step' in clean) {
  const step: number = clean.step;
  step.toFixed(0);
}
if ('optional' in clean) {
  const optional: string = clean.optional;
  optional.toUpperCase();
}
if ('nullable' in clean) {
  const present: null = clean.nullable;
  void present;
}
const literals = definedPickerOptions({ step: 0, disabled: false } as const);
const literalStep: 0 = literals.step;
const literalDisabled: false = literals.disabled;
void [disabled, nullable, maybeStep, missing, count, zero, enabled, empty, literalStep, literalDisabled];

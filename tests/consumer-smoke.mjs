import assert from 'node:assert/strict';
import { accessSync } from 'node:fs';
import { parseCivilDate, formatCivilDate, shiftCivilDate } from '@palmui/date-picker/civil';
import { mountDatePickerField, mountCalendarDatePickerField, mountTimePickerField, mountPeriodPickerField, resolveDatePickerFieldPresentation, resolvePeriodPickerFieldPresentation } from '@palmui/date-picker';

const value = parseCivilDate('2026-07-14');
assert.ok(value);
assert.equal(formatCivilDate(shiftCivilDate(value, 1)), '2026-07-15');
assert.equal(resolveDatePickerFieldPresentation({ value, format: 'iso' }).formValue, '2026-07-14');
assert.equal(resolvePeriodPickerFieldPresentation({ value: '2026-07' }).formValue, '2026-07');
for (const mount of [mountDatePickerField, mountCalendarDatePickerField, mountTimePickerField, mountPeriodPickerField]) assert.equal(typeof mount, 'function');
for (const specifier of ['@palmui/date-picker/styles.css', '@palmui/popover/dropdown-menu.css', '@palmui/tokens/palm.css', '@palmui/styles/index.css']) {
  accessSync(new URL(import.meta.resolve(specifier)));
}
console.log('Packed date-picker consumer smoke test passed');

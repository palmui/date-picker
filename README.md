# Palm UI Date Picker

Civil-date utilities and native wheel, calendar, time, period and editable date fields. Use the date model independently of the rendering engine.

## Setup

Source-package documentation for 0.1.0; registry availability is not assumed. Obtain compatible source-built archives of core, tokens, styles, popover, the upstream engine and date-picker; the [CI workflow](.github/workflows/ci.yml) records the pinned dependency set and packaging order. Install the matching archives in the consumer application. A successful main-branch CI run preserves the exact tested archive set with source revisions and SHA-256/SHA-512 checksums in its `palm-date-picker-verified-*` artifact. Its `registry-audit.json` separately reports whether matching archives are available in npm; offline verification does not imply publication.

The DOM widgets require `@shelamkoff/date-picker` ^0.2.0. Build its archive from the [canonical upstream repository](https://github.com/Shelamkoff/date-picker); no modified engine archive is needed. Load `@palmui/popover/dropdown-menu.css` for editable popovers.

```ts
import '@palmui/tokens/palm.css';
import '@palmui/styles/index.css';
import '@palmui/date-picker/styles.css';
```

## Usage

```ts
import { parseCivilDate, formatCivilDate, shiftCivilDate } from '@palmui/date-picker/civil';

const date = parseCivilDate('2026-12-08')!;
formatCivilDate(shiftCivilDate(date, 1)); // '2026-12-09'
```

The civil subpath needs no widget engine. A civil date is not a UTC timestamp.

## API overview

- `parseCivilDate(value)` returns a local Date or undefined for invalid/unrepresentable dates.
- `formatCivilDate(date)` returns YYYY-MM-DD and throws RangeError for invalid dates or years outside 0000–9999.
- `shiftCivilDate(date, days)` returns a new Date; invalid or out-of-range shifts, including a nominal target day skipped by the local timezone, throw RangeError.
- `normalizeWeekStart(value = 1)` returns an integer weekday 0–6, defaulting to Monday (1) for invalid input.
- `startOfCivilWeek(date, weekStartsOn = 1)` returns the start of the corresponding civil week.
- `pickerSelectionKey`, `normalizeCalendarSelection`, `calendarFormValue`, `inclusiveRangeDays` and range-preset helpers support single, multiple and range values. `definedPickerOptions` omits undefined keys from option records, keeps null, false and zero, and types possibly omitted keys as optional.

The native `mountWheelDatePicker`, `mountCalendarDatePicker`, `mountTimePicker` and `mountPeriodPicker` expose the upstream widget as `binding.widget` and remove only their own container on `destroy()`. Use the lower-level mounts for the engine's own field, or the editable field mounts below for the Palm presentation. 

### Editable fields

`mountPickerField(host, options)` is a framework-independent shell for text entry, custom validity, hidden form values, inline panels and anchored popovers. The caller supplies `submit`, `mountPanel` and optional `onOpenChange`. The shell never writes an unvalidated draft into form values, and owns all listeners and panel lifecycle. Load `@palmui/popover/dropdown-menu.css` with the date picker stylesheet.

`mountTimePickerField` and `mountPeriodPickerField` use the shared editable field and the pinned wheel/period engines. Their `value`, `update`, `show`, `close`, `focus` and `destroy` APIs preserve ownership and emit only committed user changes. The upstream engine adapters remain available for callers that prefer the engine's own field.

`mountDatePickerField` uses the same editable shell for wheel dates, calendar selection (single, multiple, range), calendar plus time, two-month ranges, localized presets and explicit confirmation. The range draft is not serialized to the form until Apply; Escape and Cancel discard it. Existing low-level engine mounts remain compatible.

The standalone `mountCalendarDatePickerField` accepts calendar-specific formatting, accessibility and alignment options and uses the same editable field. Native editable fields restore their initial value on form reset, discard pending edits and range drafts, and emit `onChange(value, 'reset')` only when the committed value changes. The reset listener follows the current form owner and is removed on destroy. If the original calendar or period value no longer satisfies the active constraints, reset restores the empty selection.

## Component guides

[date picker](https://github.com/palmui/palmui.github.io/blob/main/docs/components/date-picker.md). [Vue adapter](https://github.com/palmui/vue/tree/main/packages/date-picker). The gallery uses pinned dependencies; its examples are not a complete reference for every source revision.

MIT — [license](LICENSE) · [Third-party notices](THIRD_PARTY_NOTICES.md).

External values are validated before form serialization, including while a popup is closed. Wheel date/time values follow the engine's normalization rules; unavailable calendar/period selections are rejected. Typed out-of-bounds dates are rejected rather than silently clamped.

The `resolveDatePickerFieldPresentation`, `resolveCalendarDatePickerFieldPresentation`, `resolveTimePickerFieldPresentation` and `resolvePeriodPickerFieldPresentation` helpers expose the same normalized text and form presentation without mounting DOM. They are intended for server rendering and custom renderer adapters; invalid configurations are rejected by the same validation as the native fields.

The `disabledDate` constraint requires `view: 'calendar'` (including calendar plus time), or a calendar range/multiple selection. Wheel-only editable fields reject this option rather than silently accepting dates the application intended to disable.

Native editable bindings rebind form listeners on user interaction and explicit updates. After moving a mounted field (or its ancestor) to another document/shadow tree, call `refreshFormOwner()` before an immediate programmatic submit or reset without user interaction. This mirrors the standalone engine's editable binding.

Form reset reconciliation runs after the cancelable native reset event and its default action. A newer successful update or text edit supersedes an older pending reset. Canceled resets do not change the picker model. Native `requestSubmit()` reconciles completed pending resets before submit listeners read the field and its hidden form values. Direct `form.submit()` bypasses submit handlers; it does not force reconciliation.

An editable field that is natively disabled (including by an ancestor fieldset) discards its pending text and draft error at a commit attempt without publishing a change or blocking form submission. Form ownership and the first-legend exception follow the browser's native rules.

The low-level panel factory may close or destroy the field during creation. A panel returned after its mount has been retired is destroyed immediately; a later mount gets a fresh content container and cannot be replaced by the retired panel.

A date field discards uncommitted text and its draft validation error when the effective input grammar (resolved date format, selection mode, or date/time input) changes; the committed value is retained and configuration updates emit no value change. Locale changes that resolve to the same grammar, labels and custom placeholders do not discard the draft on their own. The low-level field accepts an optional stable `draftGrammar` key for this purpose.

For popup fields, a panel is staged before the opening is published. `open`, the expanded ARIA state and `onOpenChange(true)` reflect an accepted opening (after native `beforetoggle` when supported), not an attempt. A canceled opening disposes the staged panel without an open/close notification and allows an immediate retry. A callback may close or destroy the accepted popup before positioning and focus.

Call `binding.flushFormReset()` before synchronously constructing `new FormData(form)` immediately after `form.reset()`. For several editable picker bindings, flush each one first. The method reconciles completed reset events without committing an unvalidated text draft, never settles a reset event still being dispatched, and leaves unrelated form controls (including duplicate names) untouched.

The Chromium browser-coverage run accounts for one capture per passing test, including the portable lifecycle test. Its summary explicitly lists the two CDP memory probes excluded from instrumentation; they still run in the ordinary Chromium suite.

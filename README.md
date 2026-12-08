# Palm UI Date Picker

Framework-independent civil date utilities, selection/form-value contracts, localized range presets and adapters for the existing date, calendar, time and period engine. Import `@palmui/tokens/palm.css`, `@palmui/styles/index.css` and `@palmui/date-picker/styles.css`.

The native `mountWheelDatePicker`, `mountCalendarDatePicker`, `mountTimePicker` and `mountPeriodPicker` expose the upstream widget as `binding.widget` and remove only their own container on `destroy()`. The engine's own field controls are retained; the Palm custom editable field and composite range confirmation UI are separate adapter work. The exact modified engine archive is retained as a development fixture and requires the consumer to install the matching `@shelamkoff/date-picker` peer.

Use `@palmui/date-picker/civil` for civil date arithmetic without importing the engine. A civil date is not a UTC timestamp.

## Shared editable field

`mountPickerField(host, options)` is a framework-independent shell for text entry, custom validity, hidden form values, inline panels and anchored popovers. The caller supplies `submit`, `mountPanel` and optional `onOpenChange`. The shell never writes an unvalidated draft into form values, and owns all listeners and panel lifecycle. Load `@palmui/popover/dropdown-menu.css` with the date picker stylesheet.

`mountTimePickerField` and `mountPeriodPickerField` use the shared editable field and the pinned wheel/period engines. Their `value`, `update`, `show`, `close`, `focus` and `destroy` APIs preserve ownership and emit only committed user changes. The upstream engine adapters remain available for callers that prefer the engine's own field.

`mountDatePickerField` uses the same editable shell for wheel dates, calendar selection (single, multiple, range), calendar plus time, two-month ranges, localized presets and explicit confirmation. The range draft is not serialized to the form until Apply; Escape and Cancel discard it. Existing low-level engine mounts remain compatible.

Native editable fields restore their initial value on form reset, discard pending edits and range drafts, and emit `onChange(value, 'reset')` only when the committed value changes. The reset listener follows the current form owner and is removed on destroy.

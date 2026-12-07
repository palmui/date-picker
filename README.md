# Palm UI Date Picker

Framework-independent civil date utilities, selection/form-value contracts, localized range presets and adapters for the existing date, calendar, time and period engine. Import `@palmui/tokens/palm.css`, `@palmui/styles/index.css` and `@palmui/date-picker/styles.css`.

The native `mountWheelDatePicker`, `mountCalendarDatePicker`, `mountTimePicker` and `mountPeriodPicker` expose the upstream widget as `binding.widget` and remove only their own container on `destroy()`. The engine's own field controls are retained; the Palm custom editable field and composite range confirmation UI are separate adapter work. The exact modified engine archive is retained as a development fixture and requires the consumer to install the matching `@shelamkoff/date-picker` peer.

Use `@palmui/date-picker/civil` for civil date arithmetic without importing the engine. A civil date is not a UTC timestamp.

import type { DateRangePreset } from './types.js';

/** Recognize Date objects from other windows, including invalid Date values.
 * Invalid values are deliberately passed to the engine's validation. */
export function isDateObject(value: unknown): value is Date {
  if (value === null || typeof value !== 'object') return false;
  try { Date.prototype.getTime.call(value); return true; }
  catch { return false; }
}

const copyDate = (value: Date): Date => new Date(Date.prototype.getTime.call(value));

/** Capture the supported configuration graph at the explicit update boundary.
 * Callbacks retain identity. Mutable Date bounds and static range presets do
 * not retain caller-owned references, including Vue reactive option objects. */
export function snapshotPickerProps<Props extends object>(props: Props): Props {
  const snapshot = { ...props };
  if (!('options' in snapshot) || !snapshot.options || typeof snapshot.options !== 'object') return snapshot;
  const settings = { ...snapshot.options } as Record<string, unknown>;
  for (const [key, value] of Object.entries(settings)) {
    if (isDateObject(value)) settings[key] = copyDate(value);
  }
  if (Array.isArray(settings.presets)) {
    settings.presets = settings.presets.map((preset: DateRangePreset) => {
      const value = preset.value;
      return {
        ...preset,
        value: typeof value === 'function' ? value : {
          start: value.start === null ? null : copyDate(value.start),
          end: value.end === null ? null : copyDate(value.end),
        },
      };
    });
  }
  return { ...snapshot, options: settings } as Props;
}

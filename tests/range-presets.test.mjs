import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultDateRangePresets, inclusiveRangeDays } from '../dist/index.js';
import { CalendarSelectionController } from '@shelamkoff/date-picker/core';

test('range presets never silently shorten a nominal interval at a skipped date', () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = 'Pacific/Apia';
    const preset = defaultDateRangePresets(false).find(item => item.label === 'Last 7 days').value;
    assert.deepEqual(preset(new Date(2012, 0, 5, 12)), {start:null,end:null});
    const interior = preset(new Date(2012, 0, 3, 12));
    assert.equal(inclusiveRangeDays(interior), 7);
    assert.throws(() => new CalendarSelectionController({mode:'range'}, interior), RangeError);
    const valid = preset(new Date(2012, 0, 6, 12));
    assert.equal(inclusiveRangeDays(valid), 7);
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

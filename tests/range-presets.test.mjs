import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultDateRangePresets, inclusiveRangeDays, calendarFormValue, resolveDatePickerFieldPresentation } from '../dist/index.js';

test('range presets never silently shorten a nominal interval at a skipped date', () => {
  const previous = process.env.TZ;
  try {
    process.env.TZ = 'Pacific/Apia';
    const preset = defaultDateRangePresets(false).find(item => item.label === 'Last 7 days').value;
    assert.deepEqual(preset(new Date(2012, 0, 5, 12)), {start:null,end:null});
    const interior = preset(new Date(2012, 0, 3, 12));
    assert.equal(inclusiveRangeDays(interior), 7);
    assert.throws(() => resolveDatePickerFieldPresentation({value:interior,options:{view:'calendar',mode:'range'}}), RangeError);
    const valid = preset(new Date(2012, 0, 6, 12));
    assert.equal(inclusiveRangeDays(valid), 7);
    assert.equal(resolveDatePickerFieldPresentation({value:valid,options:{view:'calendar',mode:'range'}}).formValue,'2011-12-31/2012-01-06');
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
});

test('all built-in presets describe their exact civil intervals across leap and quarter boundaries',()=>{
 const labels=['Last 7 days','Last 30 days','This month','Last month','This quarter','Last quarter','This year'];
 const english=defaultDateRangePresets(false),russian=defaultDateRangePresets(true);
 assert.deepEqual(english.map(p=>p.label),labels);
 assert.deepEqual(russian.map(p=>p.label),['Последние 7 дней','Последние 30 дней','Этот месяц','Прошлый месяц','Этот квартал','Прошлый квартал','Этот год']);
 for(const [today,expected,days] of [
  [new Date(2024,1,29,12,30),['2024-02-23/2024-02-29','2024-01-31/2024-02-29','2024-02-01/2024-02-29','2024-01-01/2024-01-31','2024-01-01/2024-02-29','2023-10-01/2023-12-31','2024-01-01/2024-02-29'],[7,30,29,31,60,92,60]],
  [new Date(2026,0,1,12,30),['2025-12-26/2026-01-01','2025-12-03/2026-01-01','2026-01-01/2026-01-01','2025-12-01/2025-12-31','2026-01-01/2026-01-01','2025-10-01/2025-12-31','2026-01-01/2026-01-01'],[7,30,1,31,1,92,1]],
  [new Date(2026,3,1,12,30),['2026-03-26/2026-04-01','2026-03-03/2026-04-01','2026-04-01/2026-04-01','2026-03-01/2026-03-31','2026-04-01/2026-04-01','2026-01-01/2026-03-31','2026-01-01/2026-04-01'],[7,30,1,31,1,90,91]],
 ]){
  const before=today.getTime();
  for(const [i,preset] of english.entries()){
   const range=preset.value(today),other=russian[i].value(today);
   assert.equal(calendarFormValue(range),expected[i],preset.label);
   assert.equal(calendarFormValue(other),expected[i],russian[i].label);
   assert.equal(inclusiveRangeDays(range),days[i]);
   assert.notEqual(range.start,today);assert.notEqual(range.end,today);
   range.start.setDate(1);
   assert.equal(calendarFormValue(preset.value(today)),expected[i]);
   assert.equal(today.getTime(),before);
  }
 }
 for(const preset of [...english,...russian])assert.deepEqual(preset.value(new Date(NaN)),{start:null,end:null});
});

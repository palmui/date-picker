import test from 'node:test';import assert from 'node:assert/strict';import {parseCivilDate,formatCivilDate,shiftCivilDate,startOfCivilWeek,normalizeWeekStart,pickerSelectionKey,normalizeCalendarSelection,calendarFormValue,inclusiveRangeDays,defaultDateRangePresets,definedPickerOptions} from '../dist/index.js';
import {runInNewContext} from 'node:vm';
test('civil date parsing round trips leap dates and small years without UTC conversion',()=>{for(const key of ['0001-01-01','2024-02-29','2026-03-29','2026-10-25'])assert.equal(formatCivilDate(parseCivilDate(key)),key);for(const key of ['2025-02-29','2026-04-31','2026-13-01','26-01-01','2026-00-01','2026-01-00'])assert.equal(parseCivilDate(key),undefined);});
test('civil week arithmetic crosses month and year boundaries',()=>{assert.equal(formatCivilDate(startOfCivilWeek(parseCivilDate('2026-01-01'))),'2025-12-29');assert.equal(formatCivilDate(shiftCivilDate(parseCivilDate('2026-03-28'),2)),'2026-03-30');});
test('selection identity distinguishes types and serializes form values',()=>{const date=parseCivilDate('2026-03-29');assert.notEqual(pickerSelectionKey(date),pickerSelectionKey(String(date.getTime())));assert.deepEqual(normalizeCalendarSelection(date,'range'),{start:null,end:null});assert.deepEqual(calendarFormValue([date]),['2026-03-29']);assert.equal(calendarFormValue({start:date,end:null}),'');assert.equal(inclusiveRangeDays({start:date,end:shiftCivilDate(date,2)}),3);});
test('range presets preserve the caller date and handle year boundary',()=>{const today=parseCivilDate('2026-01-15');const presets=defaultDateRangePresets(false);const range=presets.find(p=>p.label==='Last quarter').value(today);assert.equal(formatCivilDate(range.start),'2025-10-01');assert.equal(formatCivilDate(range.end),'2025-12-31');assert.equal(formatCivilDate(today),'2026-01-15');assert.notEqual(presets[0].value(today).end,today);});

test('engine option normalization retains defined falsey values but omits undefined',()=>{
 const omitted=definedPickerOptions({step:undefined,disabled:undefined,nullable:undefined});
 for(const key of ['step','disabled','nullable'])assert.equal(Object.hasOwn(omitted,key),false);
 assert.deepEqual(omitted,{});
 const present=definedPickerOptions({step:0,disabled:false,nullable:null,empty:''});
 for(const key of ['step','disabled','nullable','empty'])assert.equal(Object.hasOwn(present,key),true);
 assert.deepEqual(present,{step:0,disabled:false,nullable:null,empty:''});
});

test('week start is independent of locale and handles all seven weekdays and invalid configuration',()=>{
 const date=parseCivilDate('2026-07-15'); // Wednesday.
 const expected=['2026-07-12','2026-07-13','2026-07-14','2026-07-15','2026-07-09','2026-07-10','2026-07-11'];
 const before=date.getTime();
 for(const [weekday,key] of expected.entries()){
  assert.equal(normalizeWeekStart(weekday),weekday);
  const start=startOfCivilWeek(date,weekday);
  assert.equal(formatCivilDate(start),key);
  assert.equal(start.getDay(),weekday);
  assert.notEqual(start,date);
 }
 for(const invalid of [undefined,null,-1,7,1.5,NaN,Infinity,'0']){
  assert.equal(normalizeWeekStart(invalid),1);
  assert.equal(formatCivilDate(startOfCivilWeek(date,invalid)),'2026-07-13');
 }
 assert.equal(date.getTime(),before);
});
test('form values and normalized selections cover all mode and partial-range combinations',()=>{
 const a=parseCivilDate('2024-02-28'),b=parseCivilDate('2024-03-01'),multiple=[b,a],range={start:a,end:b};
 for(const value of [undefined,null,a,multiple,range,{start:a,end:null},{start:null,end:b}]){
  assert.deepEqual(normalizeCalendarSelection(value,'single'),value===a?a:null);
  assert.deepEqual(normalizeCalendarSelection(value,'multiple'),value===multiple?multiple:[]);
  assert.deepEqual(normalizeCalendarSelection(value,'range'),value&&'start' in value?value:{start:null,end:null});
 }
 assert.equal(calendarFormValue(null),'');
 assert.equal(calendarFormValue(a),'2024-02-28');
 assert.deepEqual(calendarFormValue(multiple),['2024-03-01','2024-02-28']);
 assert.deepEqual(calendarFormValue([]),[]);
 assert.equal(calendarFormValue(range),'2024-02-28/2024-03-01');
 assert.equal(calendarFormValue({start:a,end:null}),'');
 assert.equal(calendarFormValue({start:null,end:b}),'');
 assert.equal(inclusiveRangeDays(range),3);
 assert.equal(inclusiveRangeDays({start:a,end:a}),1);
 assert.equal(inclusiveRangeDays({start:b,end:a}),0);
 for(const value of [null,a,multiple,{start:a,end:null},{start:null,end:b}])assert.equal(inclusiveRangeDays(value),0);
});
test('selection keys distinguish modes, order, partial bounds and exact instants',()=>{
 const a=parseCivilDate('2026-07-14'),b=parseCivilDate('2026-07-15');
 const variants=[null,'',String(a.getTime()),a,b,[a],[a,b],[b,a],[],{start:a,end:null},{start:null,end:a},{start:a,end:b},{start:b,end:a},{start:null,end:null}];
 const keys=variants.map(pickerSelectionKey);
 assert.equal(new Set(keys).size,keys.length);
 assert.equal(pickerSelectionKey(undefined),pickerSelectionKey(null));
 assert.equal(pickerSelectionKey(new Date(a.getTime())),pickerSelectionKey(a));
 assert.notEqual(pickerSelectionKey(new Date(a.getTime()+1)),pickerSelectionKey(a));
 assert.equal(pickerSelectionKey({start:new Date(a),end:new Date(b)}),pickerSelectionKey({start:a,end:b}));
});

class ConstantTimestampDate extends Date {getTime(){return 0;}}
const shadowGetTime=time=>Object.defineProperty(new Date(time),'getTime',{value(){throw new Error('overridden method called');}});
const crossRealmDate=time=>runInNewContext('new Date(time)',{time});
const crossRealmOverride=time=>runInNewContext('new (class extends Date {getTime(){return 0;}})(time)',{time});
const selectionShapes=[
 ['single',(a)=>a],
 ['multiple',(a,b)=>[a,b]],
 ['range',(a,b)=>({start:a,end:b})],
 ['start-only',(a)=>({start:a,end:null})],
 ['end-only',(a)=>({start:null,end:a})],
];
for(const [shape,selection] of selectionShapes){
 test('selection key uses actual instants for '+shape+' Dates in every realm',()=>{
  const a=parseCivilDate('2026-07-14'),b=parseCivilDate('2026-07-15');
  const ordinary=selection(a,b),reversed=selection(b,a);
  assert.notEqual(pickerSelectionKey(ordinary),pickerSelectionKey(reversed));
  for(const create of [time=>new ConstantTimestampDate(time),shadowGetTime,crossRealmDate,crossRealmOverride]){
   const first=create(a.getTime()),second=create(b.getTime());
   assert.equal(pickerSelectionKey(selection(first,second)),pickerSelectionKey(ordinary));
   assert.equal(pickerSelectionKey(selection(second,first)),pickerSelectionKey(reversed));
   assert.notEqual(pickerSelectionKey(selection(first,second)),pickerSelectionKey(selection(second,first)));
   assert.deepEqual(calendarFormValue(selection(first,second)),calendarFormValue(ordinary));
   assert.deepEqual(calendarFormValue(selection(second,first)),calendarFormValue(reversed));
  }
 });
}
test('selection keys preserve invalid Date and empty-bound representations',()=>{
 const invalid=new Date(NaN),modified=new ConstantTimestampDate(NaN);
 assert.equal(pickerSelectionKey(modified),pickerSelectionKey(invalid));
 assert.equal(pickerSelectionKey([modified]),pickerSelectionKey([invalid]));
 assert.equal(pickerSelectionKey({start:modified,end:null}),pickerSelectionKey({start:invalid,end:null}));
 assert.equal(pickerSelectionKey({start:null,end:null}),'range:undefined/undefined');
 assert.equal(pickerSelectionKey([]),'multiple:');
});

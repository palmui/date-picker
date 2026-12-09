import test from 'node:test';
import assert from 'node:assert/strict';
import {resolveDatePickerFieldPresentation,resolveCalendarDatePickerFieldPresentation,resolveTimePickerFieldPresentation,resolvePeriodPickerFieldPresentation} from '../dist/index.js';

test('headless field presentation uses canonical normalized values and shares form serialization',()=>{
 const time=resolveTimePickerFieldPresentation({name:'time',value:'09:31',options:{minuteStep:15,formatValue:value=>'At '+value}});
 assert.equal(time.value,'09:30');assert.equal(time.formValue,'09:30');assert.equal(time.displayValue,'At 09:30');
 const date=resolveDatePickerFieldPresentation({value:new Date(2026,6,1),format:'dmy',options:{minDate:new Date(2026,6,14)}});
 assert.equal(date.value,'14.07.2026');assert.equal(date.formValue,'2026-07-14');
 const range=resolveCalendarDatePickerFieldPresentation({value:{start:new Date(2026,6,8),end:new Date(2026,6,14)},format:'iso',id:'custom',options:{mode:'range',formatValue:()=> 'One week'}});
 assert.equal(range.formValue,'2026-07-08/2026-07-14');assert.equal(range.displayValue,'One week');assert.equal(range.id,'custom');
 const multiple=resolveCalendarDatePickerFieldPresentation({value:[new Date(2026,6,8),new Date(2026,6,14)],options:{mode:'multiple'}});
 assert.deepEqual(multiple.formValue,['2026-07-08','2026-07-14']);
 const period=resolvePeriodPickerFieldPresentation({value:'7/2026',options:{precision:'month',disabled:true}});
 assert.equal(period.formValue,'2026-07');assert.equal(period.disabled,true);
 assert.throws(()=>resolvePeriodPickerFieldPresentation({value:'2027-01',options:{max:'2026-12'}}),RangeError);
});


test('wheel fields reject unsupported disabled dates instead of ignoring them',()=>{
 const disabledDate=()=>true;
 assert.throws(()=>resolveDatePickerFieldPresentation({options:{view:'wheel',disabledDate}}),/disabledDate requires a calendar view/);
 assert.throws(()=>resolveDatePickerFieldPresentation({value:new Date(2026,6,14),options:{disabledDate}}),/disabledDate requires a calendar view/);
 assert.throws(()=>resolveDatePickerFieldPresentation({value:new Date(2026,6,14),options:{view:'calendar',disabledDate}}),RangeError);
 assert.doesNotThrow(()=>resolveDatePickerFieldPresentation({options:{view:'wheel',disabledDate:null}}));
});


test('empty periods validate configuration before a panel exists',()=>{
 for(const options of [{precision:'day'},{view:'unknown'},{locale:'en_US'},{min:'invalid'},{min:'2026-02',max:'2026-01'}]){
  assert.throws(()=>resolvePeriodPickerFieldPresentation({value:null,options}),RangeError);
 }
 assert.throws(()=>resolvePeriodPickerFieldPresentation({options:{onSelect:true}}),TypeError);
 assert.doesNotThrow(()=>resolvePeriodPickerFieldPresentation({value:null,options:{precision:'year',locale:'en-US',view:'wheel'}}));
});


test('range fields pass explicit validation budgets to the upstream calendar',()=>{
 const value={start:new Date(2026,6,1),end:new Date(2026,6,11)};
 const props={value,options:{mode:'range',view:'calendar',rangeValidationBudget:10}};
 assert.throws(()=>resolveDatePickerFieldPresentation(props),RangeError);
 assert.equal(resolveDatePickerFieldPresentation({...props,options:{...props.options,rangeValidationBudget:null}}).formValue,'2026-07-01/2026-07-11');
});


test('closed and headless picker fields reject invalid runtime options eagerly',()=>{
 const invalidDates=[
  {options:{view:'unknown'}},
  {format:'iso',options:{locale:'en_US'}},
  {options:{formatValue:true}},
  {options:{formatMonth:true}},
  {onChange:true},
 ];
 for(const props of invalidDates)assert.throws(()=>resolveDatePickerFieldPresentation(props));
 for(const props of [{options:{locale:'en_US'}},{options:{formatValue:true}},{options:{now:true}},{onChange:true}]){
  assert.throws(()=>resolveTimePickerFieldPresentation(props));
 }
 assert.throws(()=>resolveCalendarDatePickerFieldPresentation({options:{formatValue:true}}),TypeError);
 assert.doesNotThrow(()=>resolveDatePickerFieldPresentation({value:null,options:{view:'wheel',formatValue:null}}));
 assert.doesNotThrow(()=>resolveTimePickerFieldPresentation({options:{formatValue:null,now:null}}));
});

test('headless formatters receive normalized values without altering canonical form values or caller dates',()=>{
 const original=new Date(2026,6,14),before=original.getTime(),seen=[];
 const date=resolveDatePickerFieldPresentation({
  value:original,format:'iso',options:{view:'wheel',locale:'en',minDate:new Date(2026,6,20),
   formatValue(value){seen.push(value.getDate());value.setDate(1);return 'Formatted';}},
 });
 assert.deepEqual(seen,[20]);
 assert.equal(date.value,'2026-07-20');assert.equal(date.formValue,'2026-07-20');assert.equal(date.displayValue,'Formatted');
 assert.equal(original.getTime(),before);
 const start=new Date(2026,6,8),end=new Date(2026,6,14),range=Object.freeze({start,end}),received=[];
 const calendar=resolveCalendarDatePickerFieldPresentation({
  value:range,format:'iso',options:{mode:'range',locale:'en',formatValue(value,mode){
   received.push([mode,value.start.getDate(),value.end.getDate()]);value.start.setDate(1);value.end.setDate(2);return 'Range display';
  }},
 });
 assert.deepEqual(received,[['range',8,14]]);
 assert.equal(calendar.formValue,'2026-07-08/2026-07-14');assert.equal(calendar.displayValue,'Range display');
 assert.equal(start.getDate(),8);assert.equal(end.getDate(),14);
});
test('headless date and time options preserve disabled and readonly semantics without calling change callbacks',()=>{
 const callbacks=[];
 const date=resolveDatePickerFieldPresentation({name:'date',form:'owner',label:'Date',format:'iso',value:new Date(2026,6,14),options:{view:'wheel',disabled:true,readOnly:true,clearable:false},onChange:(...args)=>callbacks.push(args)});
 assert.equal(date.formValue,'2026-07-14');assert.equal(date.name,'date');assert.equal(date.form,'owner');assert.equal(date.label,'Date');
 assert.equal(date.disabled,true);assert.equal(date.readonly,true);assert.equal(date.clearable,false);
 const time=resolveTimePickerFieldPresentation({name:'time',value:'09:45',options:{minuteStep:15,disabled:true,readOnly:true},onChange:(...args)=>callbacks.push(args)});
 assert.equal(time.formValue,'09:45');assert.equal(time.disabled,true);assert.equal(time.readonly,true);
 assert.deepEqual(callbacks,[]);
});

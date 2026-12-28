import { formatDateText, civilDayNumber } from '@shelamkoff/date-picker/core';
import type { CalendarSelectionValue, CalendarSelectionMode } from '@shelamkoff/date-picker';
import { isDateObject } from './snapshot.js';

// Use the Date internal value consistently, even for cross-realm or subclassed Dates.
const instant = (date:Date):number => Date.prototype.getTime.call(date);
const boundInstant = (date:Date|null):number|undefined => date==null?undefined:instant(date);

export function pickerSelectionKey(value: CalendarSelectionValue | string | undefined):string {
  if(value===null||value===undefined)return '';
  if(typeof value==='string')return 'text:'+value;
  if(isDateObject(value))return 'date:'+instant(value);
  if('start' in value)return 'range:'+boundInstant(value.start)+'/'+boundInstant(value.end);
  return 'multiple:'+value.map(instant).join(',');
}
export function normalizeCalendarSelection(value: CalendarSelectionValue | undefined,mode:CalendarSelectionMode):CalendarSelectionValue{
  if(mode==='multiple')return Array.isArray(value)?value:[];
  if(mode==='range')return value&&'start' in value?value:{start:null,end:null};
  return isDateObject(value)?value:null;
}
export function calendarFormValue(value:CalendarSelectionValue):string|readonly string[]{
  if(value===null)return '';
  if(isDateObject(value))return formatDateText(value,'iso');
  if('start' in value)return value.start&&value.end?formatDateText(value.start,'iso')+'/'+formatDateText(value.end,'iso'):'';
  return value.map(date=>formatDateText(date,'iso'));
}
export function inclusiveRangeDays(value:CalendarSelectionValue):number{
  if(!value||!('start' in value)||!value.start||!value.end)return 0;
  const ordinal=(date:Date)=>civilDayNumber(date.getFullYear(),date.getMonth()+1,date.getDate());
  return Math.max(0,ordinal(value.end)-ordinal(value.start)+1);
}

/** The upstream engine distinguishes an omitted option from an explicit value.
 * Keys whose values may be undefined can be absent after normalization. */
export type DefinedPickerOptions<T> = {
  [K in keyof T as undefined extends T[K] ? never : K]: T[K]
} & {
  [K in keyof T as undefined extends T[K] ? K : never]?: Exclude<T[K], undefined>
};
export function definedPickerOptions<T extends object>(options:T):DefinedPickerOptions<T> {
  return Object.fromEntries(Object.entries(options).filter(([,value])=>value!==undefined)) as DefinedPickerOptions<T>;
}

import { TimePicker, normalizeTimeValue, createPeriodPicker, parsePeriodValue, type DatePickerChangeReason } from '@shelamkoff/date-picker';
import { definedPickerOptions } from './model.js';
import { createWidgetSlot } from './widget-slot.js';
import { mountEditablePicker, resolveEditablePresentation, type NativePickerValueOptions, type EditableConfig } from './editable.js';
import type { TimePickerProps, TimePickerOptions, PeriodPickerProps, PeriodPickerOptions } from './types.js';

export interface NativeTimePickerFieldOptions extends TimePickerProps,NativePickerValueOptions<string|null>{}
export interface NativePeriodPickerFieldOptions extends PeriodPickerProps,NativePickerValueOptions<string|null>{}
const russian=(locale?:string)=>/^ru(?:-|$)/i.test(locale??'');
function timeSettings(props:NativeTimePickerFieldOptions):TimePickerOptions{
  const o=props.options??{};
  return {...(russian(o.locale)?{pickerLabel:'Выбор времени',nowLabel:'Сейчас',clearLabel:'Очистить время',hourLabel:'Часы',minuteLabel:'Минуты'}:{}),...o,inline:true,clearable:Boolean(o.inline&&o.clearable)};
}
const timeConfig:EditableConfig<NativeTimePickerFieldOptions,string|null>={
 normalize(value,props){
   const settings=definedPickerOptions(timeSettings(props));
   new Intl.DateTimeFormat(settings.locale??'en-US');
   if(settings.formatValue!=null&&typeof settings.formatValue!=='function')throw new TypeError('formatValue must be a function or null');
   if(settings.now!=null&&typeof settings.now!=='function')throw new TypeError('now must be a function or null');
   if(value==null||value===''){normalizeTimeValue('00:00',settings);return null;}
   return normalizeTimeValue(value,settings);
 },
 presentation(props,value){
  const o=props.options??{},settings=timeSettings(props),ru=russian(o.locale),step=Math.trunc(o.minuteStep??1);
  const hint=step>=2&&step<=30?(ru?'Шаг выбора минут — '+step+' мин.':'Minute step: '+step+' min.'):undefined;
  return {...props,value:value??'',formValue:value??'',displayValue:value?o.formatValue?.(value):undefined,
    id:o.triggerId??undefined,ariaLabel:o.ariaLabel??undefined,ariaLabelledby:o.ariaLabelledby??undefined,describedBy:o.ariaDescribedby??undefined,
    inline:o.inline,disabled:o.disabled,clearable:o.clearable,invalid:o.invalid,time:true,align:o.popoverAlign,
    dialogLabel:settings.pickerLabel??'Time picker',clearLabel:settings.clearLabel??'Clear time',placeholder:o.placeholder??'HH:mm',hint,
    invalidMessage:[ru?'Введите допустимое время в формате ЧЧ:ММ.':'Enter an available time in HH:mm format.',hint].filter(Boolean).join(' ')};
 },
 parse(text,props){
   if(!text)return null;if(!/^\d{1,2}:\d{2}$/.test(text))return undefined;
   const typed=text.padStart(5,'0');
   try{return normalizeTimeValue(typed,definedPickerOptions(timeSettings(props)))===typed?typed:undefined;}
   catch(error){if(error instanceof RangeError)return undefined;throw error;}
 },
 panel(content,context){
   const host=content.ownerDocument.createElement('div');host.className='palm-ui-date-picker__mount';content.append(host);
   const widget=createWidgetSlot<string|null,TimePickerOptions,DatePickerChangeReason>(host,(element,settings)=>new TimePicker(element,settings),(value,reason)=>{if(!context.options().options?.disabled)context.publish(value,reason);});
   return {sync:()=>widget.sync(timeSettings(context.options()),context.value()),focus:widget.focus,destroy(){widget.destroy();host.remove();}};
 }
};
function periodSettings(props:NativePeriodPickerFieldOptions):PeriodPickerOptions{
 const o=props.options??{},precision=o.precision??'month';
 if(precision!=='month'&&precision!=='year')throw new RangeError('Unknown period precision');
 if(o.view!==undefined&&o.view!=='calendar'&&o.view!=='wheel')throw new RangeError('Unknown period view');
 // Validate independently of whether a widget is mounted or a value exists.
 new Intl.Locale(o.locale??'en-US');
 if(o.onSelect!=null&&typeof o.onSelect!=='function')throw new TypeError('onSelect must be a function');
 return {...(russian(o.locale)?{pickerLabel:precision==='month'?'Выбор месяца':'Выбор года',previousLabel:'Предыдущие годы',nextLabel:'Следующие годы',previousYearLabel:'Предыдущий год',nextYearLabel:'Следующий год',clearLabel:'Очистить период'}:{}),...o,precision,inline:true,clearable:Boolean(o.inline&&o.clearable)};
}
const periodConfig:EditableConfig<NativePeriodPickerFieldOptions,string|null>={
 normalize(value,props){
   const settings=periodSettings(props),precision=settings.precision??'month';
   const min=settings.min==null?null:parsePeriodValue(settings.min,precision);
   const max=settings.max==null?null:parsePeriodValue(settings.max,precision);
   if((settings.min!=null&&!min)||(settings.max!=null&&!max)||(min&&max&&min>max))throw new RangeError('Invalid period bounds');
   if(value==null||value==='')return null;
   const parsed=parsePeriodValue(value,precision);
   if(!parsed||(min&&parsed<min)||(max&&parsed>max))throw new RangeError('Period is invalid or outside the selectable bounds');
   return parsed;
 },
 presentation(props,value){
   const o=props.options??{},settings=periodSettings(props),precision=settings.precision??'month';
   return {...props,value:value??'',formValue:value??'',inline:o.inline,disabled:o.disabled,readonly:o.readOnly,clearable:o.clearable,
    dialogLabel:settings.pickerLabel??(precision==='month'?'Choose month':'Choose year'),clearLabel:settings.clearLabel??'Clear period',
    placeholder:precision==='month'?'YYYY-MM':'YYYY',invalidMessage:russian(o.locale)?'Введите допустимый период.':'Enter a selectable period.'};
 },
 parse(text,props){
   if(!text)return null;
   const settings=periodSettings(props),precision=settings.precision??'month',value=parsePeriodValue(text,precision);
   const min=settings.min?parsePeriodValue(settings.min,precision):null,max=settings.max?parsePeriodValue(settings.max,precision):null;
   return !value||(min&&value<min)||(max&&value>max)?undefined:value;
 },
 panel(content,context){
   const host=content.ownerDocument.createElement('div');host.className='palm-ui-date-picker__mount';content.append(host);
   const widget=createWidgetSlot<string|null,PeriodPickerOptions,'select'|'clear'>(host,(element,settings)=>createPeriodPicker(element,settings),(value,reason)=>{
     const o=context.options().options;if(!o?.disabled&&!o?.readOnly)context.publish(value,reason,!o?.inline&&o?.view!=='wheel');
   },(next,previous)=>next.precision!==previous.precision||next.view!==previous.view);
   return {sync:()=>widget.sync(periodSettings(context.options()),context.value()),focus:widget.focus,destroy(){widget.destroy();host.remove();}};
 }
};
export function mountTimePickerField(host:HTMLElement,options:NativeTimePickerFieldOptions={}){
 return mountEditablePicker(host,options,timeConfig);
}
export function mountPeriodPickerField(host:HTMLElement,options:NativePeriodPickerFieldOptions={}){
 return mountEditablePicker(host,options,periodConfig);
}

/** Resolve normalized field presentation without creating DOM. */
export function resolveTimePickerFieldPresentation(options:NativeTimePickerFieldOptions={}){
 return resolveEditablePresentation(options,timeConfig);
}
export function resolvePeriodPickerFieldPresentation(options:NativePeriodPickerFieldOptions={}){
 return resolveEditablePresentation(options,periodConfig);
}

import { CalendarDatePicker, CalendarSelectionController, DatePicker, DatePickerController, type DatePickerWidgetOptions, type CalendarSelectionValue, type CalendarSelectionMode, type CalendarChangeReason, type DatePickerChangeReason } from '@shelamkoff/date-picker';
import { dateTextPlaceholder, formatDateText, formatSelectionText, parseDateText, parseSelectionText, resolveDateFormat, exactLocalDateTimes, dayInterval, normalizeBounds, resolveDateTextBounds, civilDayNumber, civilDayParts } from '@shelamkoff/date-picker/core';
import { normalizeCalendarSelection, calendarFormValue, inclusiveRangeDays, definedPickerOptions, pickerSelectionKey } from './model.js';
import { defaultDateRangePresets } from './range-presets.js';
import { isDateObject, snapshotPickerProps } from './snapshot.js';
import { pickerIcon } from './icons.js';
import { createWidgetSlot } from './widget-slot.js';
import { mountEditablePicker, resolveEditablePresentation, clonePickerValue, type EditablePickerBinding, type NativePickerValueOptions, type EditableConfig, type EditablePanel, type PickerContext } from './editable.js';
import type { DatePickerProps, CalendarDatePickerProps, CalendarPickerOptions, DateTimePickerOptions, PickerOptional, DateRangePreset } from './types.js';

export interface NativeDatePickerFieldOptions extends DatePickerProps<CalendarSelectionMode>,NativePickerValueOptions<CalendarSelectionValue>{}
export interface NativeCalendarDatePickerFieldOptions extends CalendarDatePickerProps,NativePickerValueOptions<CalendarSelectionValue>{}
type InternalOptions=NativeDatePickerFieldOptions & {calendarFormatValue?: CalendarPickerOptions['formatValue']};
type Context=PickerContext<InternalOptions,CalendarSelectionValue>;
const russian=(locale?:string)=>/^ru(?:-|$)/i.test(locale??'');
const mode=(props:NativeDatePickerFieldOptions)=>props.options?.mode??'single';
function kind(props:NativeDatePickerFieldOptions){
  const o=props.options??{};
  if(o.view!==undefined&&o.view!=='wheel'&&o.view!=='calendar')throw new RangeError('Unknown date picker view');
  return mode(props)!=='single'||(o.view==='calendar'&&!o.enableTime)?'calendar':o.view==='calendar'?'calendar-time':'wheel';
}
const locked=(props:NativeDatePickerFieldOptions)=>Boolean(props.options?.disabled||props.options?.readOnly);
const format=(props:NativeDatePickerFieldOptions)=>resolveDateFormat(props.format??'locale',props.options?.locale);
const confirming=(props:NativeDatePickerFieldOptions)=>kind(props)==='calendar'&&mode(props)==='range'&&Boolean(props.options?.confirm);
function presets(props:NativeDatePickerFieldOptions):readonly DateRangePreset[]{
  const o=props.options;
  return mode(props)!=='range'||!o?.presets?[]:o.presets===true?defaultDateRangePresets(russian(o.locale)):o.presets;
}
const calendarLabels={pickerLabel:'Выбор даты',todayLabel:'Сегодня',clearLabel:'Очистить дату',previousMonthLabel:'Предыдущий месяц',nextMonthLabel:'Следующий месяц',monthLabel:'Месяц',yearLabel:'Год',previousYearLabel:'Предыдущий год',nextYearLabel:'Следующий год',previousYearsLabel:'Предыдущие годы',nextYearsLabel:'Следующие годы',backToCalendarLabel:'К календарю'};
function calendarSettings(props:NativeDatePickerFieldOptions):CalendarPickerOptions{
 const o=props.options??{};
 const {formatValue:_format,...rest}=o;
 const bounds=resolveDateTextBounds(definedPickerOptions(rest),kind(props)==='calendar-time');
 const calendarBounds=kind(props)==='calendar-time'?calendarTimeConstraints(bounds):bounds;
 return {...(russian(o.locale)?calendarLabels:{}),monthYearNavigation:true,...bounds,...calendarBounds,mode:mode(props),inline:true,
   months:mode(props)==='range'&&o.months===2?2:1,showToday:o.showToday??o.showNow,clearable:Boolean(o.inline&&o.clearable),formatValue:null};
}
function dateSettings(props:NativeDatePickerFieldOptions):DateTimePickerOptions{
 const o=props.options??{};
 const bounds=resolveDateTextBounds(definedPickerOptions(o),o.enableTime);
 return {...(russian(o.locale)?{pickerLabel:'Выбор даты',nowLabel:'Сейчас',clearLabel:'Очистить дату',dayLabel:'День',monthLabel:'Месяц',yearLabel:'Год',hourLabel:'Часы',minuteLabel:'Минуты'}:{}),...bounds,inline:true,clearable:Boolean(o.inline&&o.clearable)};
}
function validSelection(props:NativeDatePickerFieldOptions,value:CalendarSelectionValue):CalendarSelectionValue|undefined{
 try{return new CalendarSelectionController(definedPickerOptions(calendarSettings(props)),value).value;}
 catch(error){if(error instanceof RangeError)return undefined;throw error;}
}
function dateValue(value:CalendarSelectionValue):Date|null{return isDateObject(value)?value:null;}
function normalizeDate(props:NativeDatePickerFieldOptions,value:Date):Date|null{
 return new DatePickerController(definedPickerOptions(dateSettings(props)),value).value;
}
type CalendarTimeSettings=PickerOptional<Omit<DatePickerWidgetOptions,'value'|'onChange'>>;
function sameDay(a:Date,b:Date){return a.getFullYear()===b.getFullYear()&&a.getMonth()===b.getMonth()&&a.getDate()===b.getDate();}
type InstantBounds={minDate:Date;maxDate:Date};
function roundedTimeBounds(bounds:InstantBounds):InstantBounds{
 const normalized=normalizeBounds(bounds.minDate,bounds.maxDate,true);
 return {minDate:normalized.min!,maxDate:normalized.max!};
}
function ordinal(date:Date){return civilDayNumber(date.getFullYear(),date.getMonth()+1,date.getDate());}
function boundedDay(year:number,month:number,day:number,bounds:InstantBounds):InstantBounds|null{
 const interval=dayInterval(year,month,day,true);
 if(!interval)return null;
 const lower=bounds.minDate>interval[0]?bounds.minDate:interval[0];
 const upper=bounds.maxDate<interval[1]?bounds.maxDate:interval[1];
 if(lower>upper)return null;
 const matches=(value:Date)=>value.getFullYear()===year&&value.getMonth()+1===month&&value.getDate()===day;
 // Usually the clipped endpoints themselves belong to the requested day.
 // A rollback just after midnight can interrupt that day with a different
 // civil date. Resolve exact minutes in this exceptional case instead.
 let minDate:Date|undefined=matches(lower)?lower:undefined;
 let maxDate:Date|undefined=matches(upper)?upper:undefined;
 if(minDate&&maxDate)return {minDate,maxDate};
 for(let minute=0;minute<1440;minute++){
   for(const candidate of exactLocalDateTimes(year,month,day,Math.floor(minute/60),minute%60)){
     if(candidate<lower||candidate>upper)continue;
     if(!minDate||candidate<minDate)minDate=candidate;
     if(!maxDate||candidate>maxDate)maxDate=candidate;
   }
 }
 return minDate&&maxDate?{minDate,maxDate}:null;
}
function calendarTimeConstraints(bounds:InstantBounds&{disabledDate?:((date:Date)=>boolean)|null|undefined}):Pick<CalendarPickerOptions,'minDate'|'maxDate'|'disabledDate'>{
 const rounded=roundedTimeBounds(bounds),first=ordinal(rounded.minDate),last=ordinal(rounded.maxDate);
 let lo=Math.min(first,last),hi=Math.max(first,last);
 // Historical midnight rollbacks can expose a neighboring civil day even
 // when both instant endpoints have the same local date. Check neighbors
 // instead of treating the endpoint civil dates as absolute cutoffs.
 for(const n of [lo-2,lo-1,hi+1,hi+2]){
   const {year,month,day}=civilDayParts(n);
   if(year>=0&&year<=9999&&boundedDay(year,month,day,rounded)){lo=Math.min(lo,n);hi=Math.max(hi,n);}
 }
 const date=(n:number)=>{const {year,month,day}=civilDayParts(n);return dayInterval(year,month,day,false)![0];};
 const predicate=bounds.disabledDate;
 if(predicate!=null&&typeof predicate!=='function')throw new TypeError('disabledDate must be a function or null');
 return {minDate:date(lo),maxDate:date(hi),disabledDate:value=>
   !boundedDay(value.getFullYear(),value.getMonth()+1,value.getDate(),rounded)||Boolean(predicate?.(value))};
}
function dayBounds(props:NativeDatePickerFieldOptions,day:Date){
 const bounds=roundedTimeBounds(resolveDateTextBounds(definedPickerOptions(props.options??{}),true));
 return boundedDay(day.getFullYear(),day.getMonth()+1,day.getDate(),bounds);
}
/** Preserve the selected occurrence of an autumn clock fold whenever possible. */
function occurrence(day:Date,hour:number,minute:number,reference:Date|null,bounds:{minDate:Date;maxDate:Date}){
 const candidates=exactLocalDateTimes(day.getFullYear(),day.getMonth()+1,day.getDate(),hour,minute)
   .filter(date=>date>=bounds.minDate&&date<=bounds.maxDate);
 if(reference&&sameDay(day,reference)){
   const instant=reference.getTime()+((hour-reference.getHours())*60+minute-reference.getMinutes())*60_000-reference.getSeconds()*1000-reference.getMilliseconds();
   const preserved=candidates.find(date=>date.getTime()===instant);if(preserved)return preserved;
 }
 return candidates.find(date=>reference&&date.getTimezoneOffset()===reference.getTimezoneOffset())??candidates[0];
}
function combineDateTime(props:NativeDatePickerFieldOptions,day:Date,reference:Date|null):Date|null{
 const bounds=dayBounds(props,day);if(!bounds)return null;
 const requested=reference?reference.getHours()*60+reference.getMinutes():0;
 let selected:Date|undefined;
 // A selected day may not contain the old wall-clock minute (spring gap).
 // Search the closest real minute, then apply the engine's minute grid.
 for(let distance=0;distance<1440&&!selected;distance++){
   for(const minute of distance?[requested-distance,requested+distance]:[requested]){
     if(minute<0||minute>=1440)continue;
     selected=occurrence(day,Math.floor(minute/60),minute%60,reference,bounds);
     if(selected)break;
   }
 }
 return selected?new DatePickerController(definedPickerOptions({...dateSettings(props),...bounds,enableTime:true}),selected).value:null;
}
function make<K extends keyof HTMLElementTagNameMap>(document:Document,tag:K,cls=''):HTMLElementTagNameMap[K]{const element=document.createElement(tag);element.className=cls;return element;}
function button(document:Document,classes:string){const element=make(document,'button',classes);element.type='button';return element;}
function action(document:Document,variant:string){
 const element=button(document,'palm-ui-button palm-ui-button--'+variant+' palm-ui-button--sm'),label=make(document,'span','palm-ui-button__content');element.append(label);return {element,label};
}

function configuration(calendarOnly=false):EditableConfig<InternalOptions,CalendarSelectionValue>{
 let draft:CalendarSelectionValue|undefined;
 function calendarPanel(content:HTMLElement,context:Context):EditablePanel{
   const document=content.ownerDocument,layout=make(document,'div','palm-ui-date-picker__range-layout'),presetList=make(document,'div','palm-ui-date-picker__presets');
   presetList.setAttribute('role','group');
   const host=make(document,'div','palm-ui-date-picker__mount');layout.append(host);content.append(layout);
   const footer=make(document,'div','palm-ui-date-picker__range-footer'),summary=make(document,'span');summary.setAttribute('aria-live','polite');
   const cancel=action(document,'ghost'),apply=action(document,'primary');footer.append(summary,cancel.element,apply.element);
   const presetButtons:HTMLButtonElement[]=[];
   let presetValues:(CalendarSelectionValue|undefined)[]=[];
   let disposed=false;
   const current=()=>confirming(context.options())&&draft!==undefined?draft:context.value();
   function select(value:CalendarSelectionValue,reason:CalendarChangeReason){
     const props=context.options();if(locked(props)||disposed)return;
     if(confirming(props)){const previous=draft;draft=value;try{context.refresh();}catch(cause){draft=previous;throw cause;}return;}
     const complete=mode(props)!=='range'||Boolean(value&&'end'in value&&value.end);
     const close=!props.options?.inline&&(reason==='clear'||(complete&&(props.options?.closeOnSelect??mode(props)!=='multiple')));
     context.publish(value,reason==='today'&&mode(props)==='single'&&!calendarOnly?'now':reason,close);
   }
   const widget=createWidgetSlot<CalendarSelectionValue,CalendarPickerOptions,CalendarChangeReason>(host,(element,settings)=>new CalendarDatePicker(element,settings),select,(next,previous)=>next.mode!==previous.mode);
   function sync(){
     if(disposed)return;
     const props=context.options(),settings=calendarSettings(props),value=current(),ru=russian(settings.locale),items=presets(props);
     widget.sync(settings,value);
     layout.classList.toggle('palm-ui-date-picker__range-layout--presets',Boolean(items.length));
     if(items.length){
       if(presetList.parentNode!==layout)layout.prepend(presetList);
       presetList.setAttribute('aria-label',ru?'Готовые диапазоны':'Range presets');
       const today=settings.now?.()??new Date();
       presetValues=items.map(({value})=>{const range=typeof value==='function'?value(new Date(today)):value;return range.start&&range.end?validSelection(props,range):undefined;});
       while(presetButtons.length>items.length)presetButtons.pop()?.remove();
       for(const [index,item] of items.entries()){
         let control=presetButtons[index];if(!control){control=button(document,'sdp-calendar__action');control.dataset.index=String(index);presetButtons.push(control);presetList.append(control);}
         const match=presetValues[index]!==undefined&&pickerSelectionKey(presetValues[index])===pickerSelectionKey(value);
         control.setAttribute('aria-pressed',String(match));control.disabled=presetValues[index]===undefined||locked(props);
         control.replaceChildren(item.label);if(match)control.append(pickerIcon(document,'check'));
       }
     }else{presetList.remove();presetValues=[];}
     if(confirming(props)){
       const days=inclusiveRangeDays(value);
       const count=days?new Intl.NumberFormat(settings.locale,{style:'unit',unit:'day',unitDisplay:'long'}).format(days):'';
       summary.textContent=formatSelectionText(value,format(props))+(count?' · '+count:'');
       cancel.label.textContent=ru?'Отмена':'Cancel';apply.label.textContent=ru?'Применить':'Apply';apply.element.disabled=!days||locked(props);
       if(footer.parentNode!==content)content.append(footer);
     }else footer.remove();
   }
   function choosePreset(event:MouseEvent){
     if(event.defaultPrevented||disposed)return;const target=event.target as Element|null,control=target?.closest?.<HTMLButtonElement>('button[data-index]');
     if(!control||control.matches(':disabled')||!presetButtons.includes(control))return;const value=presetValues[Number(control.dataset.index)];if(value!==undefined)select(value,'select');
   }
   function discard(event:MouseEvent){if(event.defaultPrevented||disposed)return;draft=undefined;context.refresh();context.close();}
   function commit(event:MouseEvent){if(event.defaultPrevented||disposed)return;const props=context.options(),value=current();if(locked(props)||!value||!('start'in value)||!value.start||!value.end||!inclusiveRangeDays(value))return;const valid=validSelection(props,value);if(valid!==undefined)context.publish(valid,'select',true);}
   presetList.addEventListener('click',choosePreset);cancel.element.addEventListener('click',discard);apply.element.addEventListener('click',commit);
   return {sync,focus:widget.focus,destroy(){if(disposed)return;disposed=true;presetList.removeEventListener('click',choosePreset);cancel.element.removeEventListener('click',discard);apply.element.removeEventListener('click',commit);try{widget.destroy();}finally{layout.remove();footer.remove();}}};
 }
 function wheelPanel(content:HTMLElement,context:Context):EditablePanel{
   const host=make(content.ownerDocument,'div','palm-ui-date-picker__mount');content.append(host);
   const widget=createWidgetSlot<Date|null,DateTimePickerOptions,DatePickerChangeReason>(host,(element,settings)=>new DatePicker(element,settings),(value,reason)=>{if(!locked(context.options()))context.publish(value,reason);});
   return {sync:()=>widget.sync({...dateSettings(context.options()),disabled:locked(context.options())},dateValue(context.value())),focus:widget.focus,destroy(){try{widget.destroy();}finally{host.remove();}}};
 }
 function calendarTimePanel(content:HTMLElement,context:Context):EditablePanel{
   const document=content.ownerDocument,root=make(document,'div','palm-ui-date-picker__calendar-time'),calendarHost=make(document,'div'),timeHost=make(document,'div','palm-ui-date-picker__calendar-time-wheels');root.append(calendarHost,timeHost);content.append(root);
   const calendar=createWidgetSlot<CalendarSelectionValue,CalendarPickerOptions,CalendarChangeReason>(calendarHost,(element,settings)=>new CalendarDatePicker(element,settings),(selected,reason)=>{
     const props=context.options();if(locked(props))return;
     if(selected===null){context.publish(null,'clear',!props.options?.inline);return;}
     if(!(selected instanceof Date))return;
     const next=combineDateTime(props,selected,dateValue(context.value()));
     if(next)context.publish(next,reason==='today'?'now':'select');
   });
   // The time columns must operate on the selected civil day, not the
   // standalone time picker's fixed reference date. Keep the actual instant.
   const time=createWidgetSlot<Date|null,CalendarTimeSettings,DatePickerChangeReason>(timeHost,(element,settings)=>new DatePicker(element,settings),(selected,reason)=>{
     if(selected&&!locked(context.options()))context.publish(selected,reason);
   });
   function sync(){
     const props=context.options(),settings=dateSettings(props),value=dateValue(context.value());
     const seed=value??normalizeDate(props,settings.now?.()??new Date());
     if(!seed)throw new RangeError('Calendar time picker requires a representable day');
     const bounds=dayBounds(props,seed);
     if(!bounds)throw new RangeError('Calendar day has no selectable time');
     const calendarDate=value?dayInterval(value.getFullYear(),value.getMonth()+1,value.getDate(),false)?.[0]??null:null;
     calendar.sync({...calendarSettings(props),mode:'single',months:1,presets:false,confirm:false,pickerLabel:settings.pickerLabel,clearable:settings.clearable},calendarDate);
     time.sync({...bounds,inline:true,enableTime:true,timeOnly:true,pastYears:0,futureYears:0,
       now:()=>new Date(seed),locale:settings.locale,disabled:locked(props)||(!value&&validSelection(props,seed)===undefined),
       minuteStep:settings.minuteStep,visibleRows:settings.visibleRows,loop:settings.loop,hourLabel:settings.hourLabel,minuteLabel:settings.minuteLabel,
       pickerLabel:russian(settings.locale)?'Выбор времени':'Time picker'},value);
   }
   return {sync,focus:calendar.focus,destroy(){try{calendar.destroy();}finally{try{time.destroy();}finally{root.remove();}}}};
 }
 return {
   normalize(value,props){
     const settings=props.options??{};
     // Headless presentation and a closed field must validate the same
     // callback/locale contract as their eventual engine widgets.
     new Intl.DateTimeFormat(settings.locale??'en-US');
     for(const [name,callback] of [['formatValue',settings.formatValue],['formatMonth',settings.formatMonth],['formatValue',props.calendarFormatValue]] as const){
       if(callback!=null&&typeof callback!=='function')throw new TypeError(name+' must be a function or null');
     }
     // A wheel does not implement an arbitrary calendar-day predicate. Reject
     // the unsupported contract before mounting or committing any form value.
     if(kind(props)==='wheel'&&props.options?.disabledDate!=null)
       throw new RangeError('disabledDate requires a calendar view');
     const selection=normalizeCalendarSelection(value,mode(props));
     if(kind(props)==='calendar')return new CalendarSelectionController(definedPickerOptions(calendarSettings(props)),selection).value;
     const date=dateValue(selection);
     const normalized=new DatePickerController(definedPickerOptions(dateSettings(props)),date).value;
     if(kind(props)==='calendar-time')new CalendarSelectionController(definedPickerOptions({...calendarSettings(props),mode:'single' as const}),normalized);
     return normalized;
   },
   presentation(props,value){
     const o=props.options??{},isCalendar=kind(props)==='calendar',settings=isCalendar?calendarSettings(props):dateSettings(props),selected=dateValue(value),ru=russian(o.locale),fmt=format(props);
     const twoMonths=isCalendar&&mode(props)==='range'&&o.months===2,withPresets=isCalendar&&Boolean(presets(props).length);
     const rangeWidth=twoMonths?(withPresets?'both':'months'):withPresets?'presets':undefined;
     const datePlaceholder=dateTextPlaceholder(fmt,!isCalendar&&Boolean(o.enableTime));
     return {...props,value:isCalendar?formatSelectionText(value,fmt):selected?formatDateText(selected,fmt,o.enableTime):'',
       draftGrammar:fmt+':'+mode(props)+':'+(!isCalendar&&o.enableTime?'time':'date'),
       formValue:isCalendar?calendarFormValue(value):selected?formatDateText(selected,'iso',o.enableTime):'',
       displayValue:props.calendarFormatValue?props.calendarFormatValue(clonePickerValue(value),mode(props)):selected&&mode(props)==='single'?o.formatValue?.(new Date(selected)):undefined,
       id:o.triggerId??undefined,ariaLabel:o.ariaLabel??undefined,ariaLabelledby:o.ariaLabelledby??undefined,describedBy:o.ariaDescribedby??undefined,
       invalid:o.invalid,inline:o.inline,disabled:o.disabled,readonly:o.readOnly,clearable:o.clearable,align:o.popoverAlign,wide:kind(props)==='wheel'&&Boolean(o.enableTime),rangeWidth,
       dialogLabel:settings.pickerLabel??'Date picker',clearLabel:settings.clearLabel??'Clear date',placeholder:o.placeholder??(isCalendar&&mode(props)==='range'?datePlaceholder+' – '+datePlaceholder:datePlaceholder),
       invalidMessage:isCalendar?(ru?'Введите допустимую дату или диапазон.':'Enter a selectable date or range.'):(ru?'Введите корректную дату.':'Enter a valid date.')};
   },
   parse(text,props,current){
     if(kind(props)==='calendar'){
       const parsed=parseSelectionText(text,format(props),mode(props));if(parsed===undefined)return undefined;
       const valid=validSelection(props,parsed);
       if(valid===undefined||(text&&confirming(props)&&(!valid||!('end'in valid)||!valid.end)))return undefined;
       return valid;
     }
     if(!text)return null;
     try{
       const settings=dateSettings(props);
       const bounds=settings.enableTime?normalizeBounds(settings.minDate,settings.maxDate,true):undefined;
       const parsed=parseDateText(text,format(props),settings.enableTime,dateValue(current),bounds);
       if(parsed===undefined)return undefined;
       const normalized=normalizeDate(props,parsed);
       if(!normalized||normalized.getFullYear()!==parsed.getFullYear()||normalized.getMonth()!==parsed.getMonth()||normalized.getDate()!==parsed.getDate())return undefined;
       if(props.options?.enableTime&&(normalized.getHours()!==parsed.getHours()||normalized.getMinutes()!==parsed.getMinutes()))return undefined;
       if(kind(props)==='calendar-time'&&validSelection(props,normalized)===undefined)return undefined;
       return normalized;
     }catch(error){if(error instanceof RangeError)return undefined;throw error;}
   },
   panel(content,context){
     let active:EditablePanel|undefined,view:ReturnType<typeof kind>|undefined,disposed=false;
     return {sync(){
       if(disposed)return;const next=kind(context.options());
       if(next!==view||!active){
         active?.destroy();active=undefined;view=next;
         active=next==='calendar'?calendarPanel(content,context):next==='calendar-time'?calendarTimePanel(content,context):wheelPanel(content,context);
       }
       active.sync();
     },focus(){active?.focus();},destroy(){if(disposed)return;disposed=true;active?.destroy();active=undefined;}};
   },
   resetDraft(){const previous=draft;draft=undefined;return ()=>{draft=previous;};}
 };
}
export function mountDatePickerField(host:HTMLElement,options:NativeDatePickerFieldOptions={}):EditablePickerBinding<NativeDatePickerFieldOptions,CalendarSelectionValue>{
 return mountEditablePicker<CalendarSelectionValue,NativeDatePickerFieldOptions>(host,options,configuration());
}

/** Resolve the same validated display and form values used by the mounted field. */
export function resolveDatePickerFieldPresentation(options:NativeDatePickerFieldOptions={}){
 return resolveEditablePresentation<CalendarSelectionValue,NativeDatePickerFieldOptions>(options,configuration());
}

function adaptCalendarField(props:NativeCalendarDatePickerFieldOptions):InternalOptions{
   const {options,id,ariaLabel,ariaLabelledby,describedBy,invalid,align,...field}=props;
   const {formatValue,...settings}=options??{};
   return {...field,calendarFormatValue:formatValue,
     options:{...settings,view:'calendar',enableTime:false,triggerId:id,ariaLabel,ariaLabelledby,ariaDescribedby:describedBy,invalid,popoverAlign:align}};
 }

export function resolveCalendarDatePickerFieldPresentation(options:NativeCalendarDatePickerFieldOptions={}){
 return resolveEditablePresentation(adaptCalendarField(snapshotPickerProps(options)),configuration(true));
}

/** Calendar-specific field contract with the shared native implementation. */
export function mountCalendarDatePickerField(host:HTMLElement,initial:NativeCalendarDatePickerFieldOptions={}):EditablePickerBinding<NativeCalendarDatePickerFieldOptions,CalendarSelectionValue>{

 let options=snapshotPickerProps(initial);
 const binding=mountEditablePicker(host,adaptCalendarField(options),configuration(true));
 let revision=0,disposed=false;
 return {
   element:binding.element,get value(){return binding.value;},get open(){return binding.open;},
   show:binding.show,close:binding.close,focus:binding.focus,refreshFormOwner:binding.refreshFormOwner,flushFormReset:binding.flushFormReset,
   update(patch){
     if(disposed)return;
     const token=++revision,next=snapshotPickerProps({...options,...patch});
     const forwarded=adaptCalendarField(next);
     // The mounted field owns the current selection. The facade's saved
     // configuration may still contain the initial value after user input.
     if(!Object.hasOwn(patch,'value'))delete forwarded.value;
     binding.update(forwarded);
     if(!disposed&&token===revision)options=next;
   },
   destroy(){if(disposed)return;disposed=true;revision++;binding.destroy();}
 };
}

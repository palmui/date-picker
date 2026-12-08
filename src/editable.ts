import { listenFormReset } from '@palmui/core';
import { pickerSelectionKey } from './model.js';
import type { CalendarSelectionValue, DatePickerChangeReason, CalendarChangeReason } from '@shelamkoff/date-picker';
import { mountPickerField, type PickerFieldPresentation, type PickerFieldBinding, type PickerFieldPanel } from './field.js';
import type { PickerFieldProps } from './types.js';
export type NativePickerChangeReason=DatePickerChangeReason|CalendarChangeReason|'input'|'reset';
export interface NativePickerValueOptions<Value> extends PickerFieldProps {
  value?:Value|undefined;
  onChange?:((value:Value,reason:NativePickerChangeReason)=>void)|undefined;
}
export interface EditablePickerBinding<Options,Value> {
  readonly element:HTMLDivElement;
  readonly value:Value;
  readonly open:boolean;
  update(options:Partial<Options>):void;
  show():void;
  close():void;
  focus():void;
  destroy():void;
}
export interface EditablePanel extends PickerFieldPanel {sync():void}
export interface PickerContext<Options,Value>{
  options():Options;
  value():Value;
  publish(value:Value,reason:NativePickerChangeReason,close?:boolean):void;
  refresh():void;
  close():void;
}
export interface EditableConfig<Options,Value>{
  normalize(value:Value|undefined,options:Options):Value;
  presentation(options:Options,value:Value):PickerFieldPresentation;
  parse(text:string,options:Options,value:Value):Value|undefined;
  panel(content:HTMLElement,context:PickerContext<Options,Value>):EditablePanel;
  resetDraft?():void;
}
export function clonePickerValue<V extends CalendarSelectionValue|string>(value:V):V{
  if(value instanceof Date)return new Date(value) as V;
  if(value&&typeof value==='object'){
    if('start' in value)return {start:value.start?new Date(value.start):null,end:value.end?new Date(value.end):null} as V;
    return value.map(date=>new Date(date)) as unknown as V;
  }
  return value;
}
export function mountEditablePicker<Value extends CalendarSelectionValue|string,Options extends NativePickerValueOptions<Value>>(
  host:HTMLElement,initial:Options,config:EditableConfig<Options,Value>,
):EditablePickerBinding<Options,Value>{
  let options={...initial},value=clonePickerValue(config.normalize(initial.value,options)),panel:EditablePanel|undefined,field:PickerFieldBinding|undefined,disposed=false;
  const baseline=clonePickerValue(value);
  let revision=0;
  function refresh(){if(disposed)return;field?.update(config.presentation(options,value));panel?.sync();}
  function publish(next:Value,reason:NativePickerChangeReason,close=false){
    if(disposed)return;
    const previousRevision=revision;
    const normalized=clonePickerValue(config.normalize(next,options));
    if(disposed||previousRevision!==revision)return;
    const changed=pickerSelectionKey(value)!==pickerSelectionKey(normalized);
    const token=++revision;
    value=normalized;config.resetDraft?.();refresh();
    if(disposed||token!==revision)return;
    field?.reset();
    if(disposed||token!==revision)return;
    if(changed)options.onChange?.(clonePickerValue(value),reason);
    if(!disposed&&token===revision&&close)field?.close(true);
  }
  const context:PickerContext<Options,Value>={options:()=>options,value:()=>clonePickerValue(value),publish,refresh,close:()=>field?.close(true)};
  field=mountPickerField(host,{
    ...config.presentation(options,value),
    submit(text){const next=config.parse(text,options,value);if(next===undefined)return false;publish(next,text?'input':'clear');return true;},
    mountPanel(content){const mounted=config.panel(content,context);panel=mounted;try{mounted.sync();}catch(cause){panel=undefined;mounted.destroy();throw cause;}return {focus:()=>mounted.focus(),destroy(){if(panel===mounted)panel=undefined;mounted.destroy();}};},
    onOpenChange(){config.resetDraft?.();}
  });
  const control=field;
  // Resolve the current form, including external ownership and inline pickers
  // whose editable input is not attached to the document.
  const resolveOwner=()=>{
    if(options.form!==undefined){
      const owner=control.element.ownerDocument.getElementById(options.form);
      return owner?.tagName==='FORM'?owner as HTMLFormElement:null;
    }
    return control.element.closest('form');
  };
  const resetForm=()=>{
    if(disposed)return;
    const next=clonePickerValue(config.normalize(clonePickerValue(baseline),options));
    const changed=pickerSelectionKey(value)!==pickerSelectionKey(next);
    const token=++revision;
    value=next;config.resetDraft?.();refresh();
    if(disposed||token!==revision)return;
    control.reset();control.close();
    if(!disposed&&token===revision&&changed)options.onChange?.(clonePickerValue(value),'reset');
  };
  let releaseReset:()=>void;
  try{releaseReset=listenFormReset(control.element,resetForm,resolveOwner);}catch(error){control.destroy();throw error;}
  return {element:control.element,get value(){return clonePickerValue(value);},get open(){return control.open;},show:()=>control.show(),close:()=>control.close(),focus:()=>control.focus(),update(patch){
    if(disposed)return;
    const next={...options,...patch};
    const normalized=clonePickerValue(config.normalize('value'in patch?patch.value:value,next));
    revision++;options=next;value=normalized;config.resetDraft?.();refresh();
  },destroy(){if(disposed)return;disposed=true;revision++;try{releaseReset();}finally{try{control.destroy();}finally{panel=undefined;}}}};
}

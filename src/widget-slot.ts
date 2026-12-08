import type { CalendarSelectionValue } from '@shelamkoff/date-picker';
import { definedPickerOptions, pickerSelectionKey, type DefinedPickerOptions } from './model.js';
import type { PickerFieldPanel } from './field.js';
import { isDateObject } from './snapshot.js';

export interface PickerWidget<Value,Settings extends object> {
  readonly value:Value;
  setValue(value:Value):void;
  update(options:DefinedPickerOptions<Settings>&{value?:Value}):void;
  focus():void;
  destroy():void;
}
export interface WidgetSlot<Value,Settings extends object> extends PickerFieldPanel {sync(settings:Settings,value:Value):void}
const equal=(a:unknown,b:unknown)=>isDateObject(a)&&isDateObject(b)?Date.prototype.getTime.call(a)===Date.prototype.getTime.call(b):Object.is(a,b);
export function createWidgetSlot<Value extends CalendarSelectionValue|string,Settings extends object,Reason>(
  host:HTMLElement,create:(element:HTMLElement,options:DefinedPickerOptions<Settings>&{value:Value;onChange:(value:Value,reason:Reason)=>void})=>PickerWidget<Value,Settings>,
  change:(value:Value,reason:Reason)=>void,requiresRemount?:(next:Settings,previous:Settings)=>boolean,
):WidgetSlot<Value,Settings>{
  let widget:PickerWidget<Value,Settings>|undefined,previous:Settings|undefined,revision=0,syncing=false,disposed=false;
  function release(){revision++;const current=widget;widget=undefined;previous=undefined;current?.destroy();}
  return {
    sync(settings,value){
      if(disposed)return;
      const next=definedPickerOptions(settings),old=previous?definedPickerOptions(previous):undefined;
      const removed=old&&Object.keys(old).some(key=>!Object.hasOwn(next,key));
      const changed=!old||removed||Object.entries(next).some(([key,value])=>!equal(value,(old as Record<string,unknown>)[key]));
      syncing=true;
      try{
        if(widget&&previous&&(removed||requiresRemount?.(settings,previous)))release();
        if(!widget){
          const currentRevision=++revision;
          widget=create(host,{...next,value,onChange(selected,reason){if(!disposed&&!syncing&&currentRevision===revision)change(selected,reason);}});
        }else{
          if(changed)widget.update({...next,value});
          else if(pickerSelectionKey(widget.value)!==pickerSelectionKey(value))widget.setValue(value);
        }
        previous={...settings};
      }finally{syncing=false;}
    },
    focus(){if(!disposed)widget?.focus();},
    destroy(){if(disposed)return;disposed=true;release();}
  };
}

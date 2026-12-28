import { pickerSelectionKey } from './model.js';
import { isDateObject, snapshotPickerProps } from './snapshot.js';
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
  /** Refresh form event ownership after a programmatic DOM tree move. */
  refreshFormOwner():void;
  /** Reconcile completed native resets before synchronously reading form data. */
  flushFormReset():void;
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
  resetDraft?():void|(()=>void);
}
function validateChangeCallback<Value>(options:NativePickerValueOptions<Value>):void{
  if(options.onChange!=null&&typeof options.onChange!=='function')throw new TypeError('onChange must be a function');
}
export function clonePickerValue<V extends CalendarSelectionValue|string>(value:V):V{
  if(isDateObject(value))return new Date(Date.prototype.getTime.call(value)) as V;
  if(value&&typeof value==='object'){
    if('start' in value)return {start:value.start?new Date(value.start):null,end:value.end?new Date(value.end):null} as V;
    return value.map(date=>new Date(date)) as unknown as V;
  }
  return value;
}
/** Shared DOM-free normalization and presentation for server renderers. */
export function resolveEditablePresentation<Value extends CalendarSelectionValue|string,Options extends NativePickerValueOptions<Value>>(
  initial:Options,config:EditableConfig<Options,Value>,
):PickerFieldPresentation{
  const options=snapshotPickerProps(initial);
  validateChangeCallback(options);
  const value=clonePickerValue(config.normalize(options.value,options));
  return config.presentation(options,value);
}

export function mountEditablePicker<Value extends CalendarSelectionValue|string,Options extends NativePickerValueOptions<Value>>(
  host:HTMLElement,initial:Options,config:EditableConfig<Options,Value>,
):EditablePickerBinding<Options,Value>{
  let options=snapshotPickerProps(initial);
  validateChangeCallback(options);
  let value=clonePickerValue(config.normalize(options.value,options)),panel:EditablePanel|undefined,field:PickerFieldBinding|undefined,disposed=false;
  const baseline=clonePickerValue(value);
  let revision=0,resetEpoch=0;
  const resetTasks=new Map<ReturnType<typeof setTimeout>,{event:Event;settle:()=>void}>();
  function flushResets(){
    for(const [task,pending] of [...resetTasks]){
      if(pending.event.eventPhase!==0||!resetTasks.delete(task))continue;
      clearTimeout(task);pending.settle();
    }
  }
  let presentation=config.presentation(options,value),parsingGrammar=presentation.draftGrammar;
  function refresh(){
    if(disposed)return;
    const token=revision,next=config.presentation(options,value);
    if(disposed||token!==revision)return;
    panel?.sync();
    if(disposed||token!==revision)return;
    field?.update(next);
    if(!disposed&&token===revision)presentation=next;
  }
  // Stage validation/formatting before mutating state. Sync existing widgets
  // before serializing new form values; roll back both on a failed render.
  function apply(nextOptions:Options,nextValue:Value):number|undefined{
    const beforeRevision=revision,nextPresentation=config.presentation(nextOptions,nextValue);
    if(disposed||revision!==beforeRevision)return;
    const previousOptions=options,previousValue=value,previousPresentation=presentation,previousGrammar=parsingGrammar;
    const token=++revision;
    const restoreDraft=config.resetDraft?.();
    options=nextOptions;value=nextValue;parsingGrammar=nextPresentation.draftGrammar;
    let fieldAttempted=false;
    try{
      panel?.sync();
      if(disposed||revision!==token)return;
      fieldAttempted=true;field?.update(nextPresentation);
      if(disposed||revision!==token)return;
      presentation=nextPresentation;
      resetEpoch++;
      return token;
    }catch(cause){
      if(!disposed&&revision===token){
        revision++;options=previousOptions;value=previousValue;presentation=previousPresentation;parsingGrammar=previousGrammar;restoreDraft?.();
        try{
          if(fieldAttempted)field?.update(previousPresentation);
          panel?.sync();
        }catch(rollback){
          // Do not conceal a failed recovery or silently accept partial state.
          throw new AggregateError([cause,rollback],'Picker update and rollback failed');
        }
      }
      throw cause;
    }
  }
  function publish(next:Value,reason:NativePickerChangeReason,close=false){
    if(disposed)return;
    const previousRevision=revision;
    const normalized=clonePickerValue(config.normalize(next,options));
    if(disposed||previousRevision!==revision)return;
    const changed=pickerSelectionKey(value)!==pickerSelectionKey(normalized);
    const token=apply(options,normalized);
    if(token===undefined||disposed||token!==revision)return;
    field?.reset();
    if(disposed||token!==revision)return;
    if(changed)options.onChange?.(clonePickerValue(value),reason);
    if(!disposed&&token===revision&&close)field?.close(true);
  }
  const context:PickerContext<Options,Value>={options:()=>options,value:()=>clonePickerValue(value),publish,refresh,close:()=>field?.close(true)};
  field=mountPickerField(host,{
    ...presentation,
    beforeCommit:flushResets,
    submit(text){
      // Caller-owned widget callbacks can trigger a submit during configuration
      // staging, before the field has discarded a draft from the old grammar.
      if(parsingGrammar!==presentation.draftGrammar)return false;
      const next=config.parse(text,options,value);if(next===undefined)return false;publish(next,text?'input':'clear');return true;
    },
    mountPanel(content){const mounted=config.panel(content,context);panel=mounted;try{mounted.sync();}catch(cause){panel=undefined;mounted.destroy();throw cause;}return {focus:()=>mounted.focus(),destroy(){if(panel===mounted)panel=undefined;mounted.destroy();}};},
    onOpenChange(){config.resetDraft?.();}
  });
  const control=field;
  // Resolve the current form, including external ownership and inline pickers
  // whose editable input is not attached to the document.
  const resolveOwner=()=>{
    if(options.form!==undefined){
      // Form-associated elements resolve IDs within their own tree scope,
      // not across the document/shadow boundary. Match that native rule even
      // for inline pickers that have no connected visible input.
      const root=control.element.getRootNode();
      const owner='getElementById' in root?(root as Document|ShadowRoot).getElementById(options.form):null;
      return owner?.tagName==='FORM'?owner as HTMLFormElement:null;
    }
    return control.element.closest('form');
  };
  const resetForm=()=>{
    if(disposed)return;
    const beforeRevision=revision;
    let next:Value;
    try{next=clonePickerValue(config.normalize(clonePickerValue(baseline),options));}
    catch(cause){
      if(!(cause instanceof RangeError))throw cause;
      // The original value may no longer fit the current mode or bounds.
      next=clonePickerValue(config.normalize(undefined,options));
    }
    if(disposed||revision!==beforeRevision)return;
    const changed=pickerSelectionKey(value)!==pickerSelectionKey(next);
    const token=apply(options,next);
    if(token===undefined||disposed||token!==revision)return;
    control.reset();control.close();
    if(!disposed&&token===revision&&changed)options.onChange?.(clonePickerValue(value),'reset');
  };
  // A native reset is cancelable and its default action runs after event
  // dispatch. Capture the current epoch and owner before deferring it.
  function listenReset(root:Node):()=>void{
    function onReset(event:Event){
      const owner=resolveOwner();
      if(disposed||!owner||event.target!==owner||control.element.getRootNode()!==root)return;
      const epoch=resetEpoch;
      // The browser validates before dispatching submit. Native reset does
      // not remove custom validity, so allow a later requestSubmit to reach
      // the reconciliation hook. Restore the error for a canceled reset.
      if(control.input.validity.customError)control.input.setCustomValidity('');
      const settle=()=>{
        if(disposed)return;
        if(event.defaultPrevented||resolveOwner()!==owner||control.element.getRootNode()!==root||resetEpoch!==epoch){
          control.update({});return;
        }
        resetForm();
      };
      const task=setTimeout(()=>{resetTasks.delete(task);settle();},0);
      resetTasks.set(task,{event,settle});
    }
    root.addEventListener('reset',onReset,true);
    return ()=>{
      root.removeEventListener('reset',onReset,true);
      const hadPending=resetTasks.size>0;
      for(const task of resetTasks.keys())clearTimeout(task);
      resetTasks.clear();
      if(hadPending&&!disposed)control.update({});
    };
  }
  let releaseReset:(()=>void)|undefined,resetRoot:Node|undefined;
  function refreshFormOwner(){
    if(disposed)return;
    control.refreshFormOwner();
    const next=control.element.getRootNode();
    if(next===resetRoot)return;
    const release=listenReset(next);
    releaseReset?.();releaseReset=release;resetRoot=next;
  }
  const ownerEvents=['focusin','pointerdown','input'] as const;
  function onOwnerEvent(event:Event){
    refreshFormOwner();
    if(event.type==='input'&&event.target===control.input)resetEpoch++;
  }
  try{
    refreshFormOwner();
    for(const event of ownerEvents)control.element.addEventListener(event,onOwnerEvent,true);
  }catch(error){releaseReset?.();control.destroy();throw error;}
  return {element:control.element,get value(){return clonePickerValue(value);},get open(){return control.open;},
    refreshFormOwner,flushFormReset:flushResets,show(){refreshFormOwner();control.show();},close:()=>control.close(),focus(){refreshFormOwner();control.focus();},update(patch){
    if(disposed)return;
    refreshFormOwner();
    const beforeRevision=revision,next=snapshotPickerProps({...options,...patch});
    validateChangeCallback(next);
    const normalized=clonePickerValue(config.normalize('value'in patch?patch.value:value,next));
    if(!disposed&&revision===beforeRevision)apply(next,normalized);
  },destroy(){if(disposed)return;disposed=true;revision++;
    for(const event of ownerEvents)control.element.removeEventListener(event,onOwnerEvent,true);
    try{releaseReset?.();}finally{releaseReset=undefined;resetRoot=undefined;try{control.destroy();}finally{panel=undefined;}}
  }};
}

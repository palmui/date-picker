import { observeAnchoredPosition, listenOutside, showNativePopover, hideNativePopover, type Positioner } from '@palmui/popover';
import type { PickerFieldProps } from './types.js';
import { pickerIcon } from './icons.js';
export interface PickerFieldPresentation extends PickerFieldProps {
  id?:string|undefined;
  ariaLabel?:string|undefined;
  ariaLabelledby?:string|undefined;
  describedBy?:string|undefined;
  dialogLabel:string;
  clearLabel:string;
  placeholder:string;
  invalidMessage:string;
  hint?:string|undefined;
  value:string;
  formValue?:string|readonly string[]|undefined;
  displayValue?:string|undefined;
  /** Change the grammar key when an existing text draft must not be reinterpreted. */
  draftGrammar?:string|undefined;
  inline?:boolean|undefined;
  disabled?:boolean|undefined;
  readonly?:boolean|undefined;
  invalid?:boolean|undefined;
  clearable?:boolean|undefined;
  time?:boolean|undefined;
  wide?:boolean|undefined;
  rangeWidth?:'months'|'presets'|'both'|undefined;
  align?:'start'|'end'|undefined;
}
export interface PickerFieldPanel {focus():void;destroy():void}
export interface PickerFieldOptions extends PickerFieldPresentation {
  submit(text:string):boolean;
  /** Reconcile completed native form actions before accepting a draft. */
  beforeCommit?:()=>void;
  mountPanel(content:HTMLElement):PickerFieldPanel;
  /** Reports committed popup visibility, not an attempted or vetoed opening. */
  onOpenChange?:((open:boolean)=>void)|undefined;
}
export interface PickerFieldBinding {
  readonly element:HTMLDivElement;
  readonly input:HTMLInputElement;
  readonly open:boolean;
  update(options:Partial<PickerFieldOptions>):void;
  show(focusPicker?:boolean):void;
  close(restoreFocus?:boolean):void;
  focus():void;
  reset():void;
  refreshFormOwner():void;
  destroy():void;
}
let sequence=0;
function make<K extends keyof HTMLElementTagNameMap>(document:Document,tag:K,cls=''):HTMLElementTagNameMap[K]{const node=document.createElement(tag);node.className=cls;return node;}
function set(node:Element,key:string,value:string|undefined|null){if(value===undefined||value===null)node.removeAttribute(key);else node.setAttribute(key,value);}

/** The field owns draft text, validity, form representation, popup geometry and the panel lifecycle. */
export function mountPickerField(host:HTMLElement,initial:PickerFieldOptions):PickerFieldBinding{
  const document=host.ownerDocument,view=document.defaultView;
  let id:string;do{id='palm-date-field-'+(++sequence);}while(document.getElementById(id+'-input')||document.getElementById(id+'-panel'));
  let options={...initial},draft=initial.value,dirty=false,editing=false,invalid=false,visible=false,disposed=false,committing=false;
  const root=make(document,'div','palm-ui-date-picker'),label=make(document,'label','palm-ui-field__label'),inlineLabel=make(document,'span','palm-ui-field__label');
  const anchor=make(document,'div','palm-ui-date-picker__field'),shell=make(document,'span','palm-ui-input-shell');
  shell.dataset.adorned='true';
  const input=make(document,'input','palm-ui-input');input.type='text';input.autocomplete='off';input.setAttribute('role','combobox');input.setAttribute('aria-haspopup','dialog');
  const trailing=make(document,'span','palm-ui-input-adornment palm-ui-input-adornment--trailing');
  const clear=make(document,'button','palm-ui-input-action'),toggle=make(document,'button','palm-ui-input-action');clear.type='button';toggle.type='button';
  clear.append(pickerIcon(document,'x'));toggle.setAttribute('aria-haspopup','dialog');trailing.append(toggle);shell.append(input,trailing);anchor.append(shell);
  const message=make(document,'span');message.setAttribute('aria-live','polite');
  const popup=make(document,'div');let content=make(document,'div');popup.id=id+'-panel';popup.append(content);
  let panel:PickerFieldPanel|undefined,positioner:Positioner|undefined,removeOutside:(()=>void)|undefined,observer:ResizeObserver|undefined;
  let panelRevision=0,contentRevision=0,mountingRevision:number|undefined,openingRevision:number|undefined;
  let hiddenInputs:HTMLInputElement[]=[];
  let submitRoot:Node|undefined;
  let timeIcon:boolean|undefined;
  function measure(){
    if(disposed||options.inline)return;
    const width=trailing.offsetWidth;
    if(width)shell.style.setProperty('--palm-input-trailing-width',width+'px');
    else shell.style.removeProperty('--palm-input-trailing-width');
    content.style.setProperty('--palm-ui-date-picker-anchor-width',anchor.getBoundingClientRect().width+'px');
  }
  function display(){
    const next=!editing&&!dirty?options.displayValue??draft:draft;
    if(input.value!==next)input.value=next;
    const showClear=Boolean(options.clearable&&draft&&!options.readonly);
    if(showClear&&clear.parentNode!==trailing)trailing.prepend(clear);else if(!showClear)clear.remove();
    input.setCustomValidity(invalid?options.invalidMessage:'');
    set(input,'aria-invalid',invalid||options.invalid?'true':undefined);
    const description=[invalid?id+'-error':options.hint?id+'-hint':'',options.describedBy].filter(Boolean).join(' ');
    set(input,'aria-describedby',description||undefined);
    if(!options.inline&&(invalid||options.hint)){
      message.id=id+(invalid?'-error':'-hint');message.className=invalid?'palm-ui-field__error':'palm-ui-field__hint';
      message.textContent=invalid?options.invalidMessage:options.hint??'';if(message.parentNode!==root)root.insertBefore(message,popup.parentNode===root?popup:null);
    }else message.remove();
    measure();
  }
  function syncForm(){
    const values=options.name?(typeof options.formValue==='string'?[options.formValue]:options.formValue??[]):[];
    while(hiddenInputs.length>values.length)hiddenInputs.pop()?.remove();
    for(const [i,value] of values.entries()){
      let hidden=hiddenInputs[i];
      if(!hidden){hidden=make(document,'input');hidden.type='hidden';hiddenInputs.push(hidden);root.insertBefore(hidden,root.children[i]??null);}
      hidden.name=options.name??'';hidden.disabled=Boolean(options.disabled);hidden.value=value;set(hidden,'form',options.form);
    }
  }
  function syncOpen(){
    input.setAttribute('aria-expanded',String(visible));toggle.setAttribute('aria-expanded',String(visible));
    set(input,'aria-controls',visible?popup.id:undefined);set(toggle,'aria-controls',visible?popup.id:undefined);
  }
  function presentation(){
    root.className='palm-ui-date-picker palm-ui-field-appearance--'+(options.appearance??'filled');set(root,'data-palm-radius',options.radius);
    input.id=options.id??id+'-input';label.htmlFor=input.id;label.textContent=options.label??'';inlineLabel.textContent=options.label??'';
    input.className='palm-ui-input'+(options.size?' palm-ui-field-size--'+options.size:'');
    input.disabled=Boolean(options.disabled);input.readOnly=Boolean(options.readonly);input.placeholder=options.placeholder;set(input,'form',options.form);
    set(input,'aria-label',options.ariaLabel??(!options.label&&!options.ariaLabelledby?options.dialogLabel:undefined));set(input,'aria-labelledby',options.ariaLabelledby);
    clear.disabled=toggle.disabled=Boolean(options.disabled);clear.setAttribute('aria-label',options.clearLabel);toggle.setAttribute('aria-label',options.dialogLabel);
    if(timeIcon!==Boolean(options.time)){timeIcon=Boolean(options.time);toggle.replaceChildren(pickerIcon(document,timeIcon?'clock':'calendar'));}
    if(options.inline){label.remove();anchor.remove();if(options.label){if(inlineLabel.parentNode!==root)root.insertBefore(inlineLabel,popup.parentNode===root?popup:null);}else inlineLabel.remove();}
    else{inlineLabel.remove();if(options.label){if(label.parentNode!==root)root.insertBefore(label,anchor.parentNode===root?anchor:popup.parentNode===root?popup:null);}else label.remove();if(anchor.parentNode!==root)root.insertBefore(anchor,popup.parentNode===root?popup:null);}
    if(options.inline){popup.className='palm-ui-date-picker__inline';popup.removeAttribute('popover');popup.removeAttribute('role');popup.removeAttribute('aria-label');content.className='';content.removeAttribute('style');popup.removeAttribute('style');}
    else{
      popup.className='palm-ui-dropdown-menu palm-ui-date-picker__popup';popup.setAttribute('popover','manual');popup.setAttribute('role','dialog');popup.setAttribute('aria-label',options.dialogLabel);
      content.className=['palm-ui-dropdown-menu__content','palm-ui-date-picker__content',options.time?'palm-ui-date-picker__content--time':'',options.wide?'palm-ui-date-picker__content--wide':'',options.rangeWidth?'palm-ui-date-picker__content--range-'+options.rangeWidth:''].filter(Boolean).join(' ');
    }
    syncForm();syncOpen();display();
  }
  function mountPanel():boolean{
    if(panel)return true;
    const revision=panelRevision;
    if(mountingRevision===revision)return false;
    // A caller can still write into a retired factory's content until it
    // returns. Give each new mount its own container, preserving presentation.
    if(contentRevision!==revision){
      content=content.cloneNode(false) as HTMLDivElement;
      popup.replaceChildren(content);contentRevision=revision;
    }
    const target=content;mountingRevision=revision;root.append(popup);
    try{
      const mounted=options.mountPanel(target);
      if(disposed||revision!==panelRevision){
        try{mounted.destroy();}finally{target.replaceChildren();}
        return false;
      }
      panel=mounted;return true;
    }catch(cause){
      target.replaceChildren();if(revision===panelRevision)popup.remove();
      throw cause;
    }finally{if(mountingRevision===revision)mountingRevision=undefined;}
  }
  function releasePanel(){
    // Retire the attempt before invoking any caller-owned cleanup.
    panelRevision++;const old=panel,target=content;panel=undefined;
    try{old?.destroy();}finally{
      target.replaceChildren();if(content===target)popup.remove();
    }
  }
  function releasePosition(){positioner?.destroy();positioner=undefined;removeOutside?.();removeOutside=undefined;}
  function reset(){draft=options.value;dirty=false;invalid=false;display();}
  function focus(){if(disposed)return;bindSubmitRoot();if(options.inline)panel?.focus();else if(input.isConnected)input.focus({preventScroll:true});}
  function commit(){
    if(!disposed)options.beforeCommit?.();
    // Native disabledness includes ancestor fieldsets and their first-legend
    // exception. A disabled editor must not publish or invalidate a form
    // during blur or requestSubmit, even if it has an earlier draft/error.
    if(!disposed&&!committing&&!options.inline&&input.matches(':disabled')){
      if(dirty||invalid)reset();
      return true;
    }
    if(!dirty||options.disabled||options.readonly||disposed||committing)return !invalid;
    committing=true;
    try{
      if(!options.submit(draft.trim())){invalid=true;display();return false;}
      if(!disposed)reset();
      return true;
    }finally{committing=false;}
  }
  function close(restoreFocus=false){
    const wasVisible=visible;
    if(!wasVisible&&openingRevision!==panelRevision)return;
    openingRevision=undefined;visible=false;syncOpen();
    try{releasePosition();hideNativePopover(popup);}finally{
      releasePanel();if(wasVisible)options.onOpenChange?.(false);
      if(restoreFocus&&!disposed)focus();
    }
  }
  function dismiss(){if(!disposed){commit();close();}}
  function position(focusPicker=false){
    const revision=panelRevision;releasePosition();measure();popup.style.visibility='hidden';
    const binding=observeAnchoredPosition({anchor,panel:popup,content,align:options.align??'start',tokenPrefix:'dropdown-menu',fitAvailableHeight:true,scrollBehavior:'dismiss',
      onDismiss:dismiss,onPosition(p){if(!visible||revision!==panelRevision)return;Object.assign(popup.style,{left:p.left+'px',top:p.top+'px',width:p.width+'px',height:p.height+'px',maxHeight:p.maxHeight+'px',visibility:'visible'});popup.style.setProperty('--palm-anchored-content-max-height',p.contentMaxHeight+'px');}});
    if(!visible||revision!==panelRevision){binding.destroy();return;}
    positioner=binding;removeOutside=listenOutside(root,dismiss);
    if(focusPicker)panel?.focus();
  }
  function show(focusPicker=false){
    bindSubmitRoot();
    if(disposed||options.inline||options.disabled||!root.isConnected)return;
    if(visible){if(focusPicker)panel?.focus();return;}
    const revision=panelRevision;
    if(openingRevision===revision)return;
    openingRevision=revision;
    const current=()=>!disposed&&revision===panelRevision&&openingRevision===revision;
    try{
      if(!mountPanel()||!current())return;
      measure();popup.style.visibility='hidden';
      showNativePopover(popup);
      if(!current())return;
      // beforetoggle can veto the native opening without throwing. Retire the
      // staged panel without publishing ARIA, notifications or positioning.
      if(typeof popup.showPopover==='function'&&popup.hasAttribute('popover')&&!popup.matches(':popover-open')){close();return;}
      visible=true;syncOpen();
      options.onOpenChange?.(true);
      if(!current()||!visible)return;
      position(focusPicker);
    }catch(cause){if(current())close();throw cause;}
    finally{if(openingRevision===revision)openingRevision=undefined;}
  }
  // requestSubmit() does not blur the focused input. Commit before the
  // form's submit listeners/default action can read the hidden form values.
  function formOwner(){
    if(!options.inline)return input.form;
    if(options.form===undefined)return root.closest('form');
    const tree=root.getRootNode();
    const owner='getElementById'in tree?(tree as Document|ShadowRoot).getElementById(options.form):null;
    return owner?.tagName==='FORM'?owner:null;
  }
  function onFormSubmit(event:Event){
    if(event.defaultPrevented||disposed||event.target!==formOwner())return;
    try{
      if(options.inline){options.beforeCommit?.();return;}
      if(!commit()){event.preventDefault();input.reportValidity();}
    }catch(error){event.preventDefault();throw error;}
  }
  function bindSubmitRoot(){
    if(disposed)return;
    const next=root.getRootNode();
    if(next===submitRoot)return;
    if(submitRoot&&submitRoot!==document)submitRoot.removeEventListener('submit',onFormSubmit,true);
    submitRoot=next;
    if(next!==document)next.addEventListener('submit',onFormSubmit,true);
  }
  function edit(){if(options.disabled||options.readonly)return;bindSubmitRoot();draft=input.value;dirty=true;invalid=false;display();}
  function onFocus(){bindSubmitRoot();editing=true;display();}
  function onBlur(){editing=false;display();}
  function onInputKey(event:KeyboardEvent){
    if(event.defaultPrevented||event.isComposing||options.disabled)return;
    if(event.key==='ArrowDown'){event.preventDefault();show(true);}
    else if(event.key==='Enter'){event.preventDefault();if(dirty){if(commit())close();}else show(true);}
  }
  function onEscape(event:KeyboardEvent){
    if(event.key!=='Escape'||event.defaultPrevented||event.isComposing||(!visible&&!dirty))return;
    event.preventDefault();event.stopPropagation();reset();close(true);
  }
  function focusout(event:FocusEvent){if(!options.inline&&!visible&&!root.contains(event.relatedTarget as Node|null))commit();}
  function activate(){if(visible){commit();close(true);}else show(true);}
  function clearValue(){if(options.disabled||options.readonly)return;draft='';dirty=true;invalid=false;if(commit())focus();}
  const clickInput=()=>show();
  function focusAdornment(event:PointerEvent){if(event.defaultPrevented||event.button!==0||options.disabled)return;const target=event.target as Element|null;if(target?.closest?.('button'))return;event.preventDefault();focus();}
  const listeners=[ [input,'input',edit],[input,'focus',onFocus],[input,'blur',onBlur],[input,'click',clickInput],[input,'keydown',onInputKey],[root,'keydown',onEscape],[root,'focusout',focusout],[toggle,'click',activate],[clear,'click',clearValue],[trailing,'pointerdown',focusAdornment] ] as const;
  for(const [node,event,handler] of listeners)node.addEventListener(event,handler as EventListener);
  host.append(root);
  document.addEventListener('submit',onFormSubmit,true);bindSubmitRoot();
  function destroy(){
    if(disposed)return;disposed=true;visible=false;
    observer?.disconnect();observer=undefined;
    document.removeEventListener('submit',onFormSubmit,true);
    if(submitRoot&&submitRoot!==document)submitRoot.removeEventListener('submit',onFormSubmit,true);
    submitRoot=undefined;
    for(const [node,event,handler] of listeners)node.removeEventListener(event,handler as EventListener);
    try{releasePosition();hideNativePopover(popup);}finally{try{releasePanel();}finally{root.remove();}}
  }
  try{
    presentation();if(options.inline)mountPanel();
    if(view?.ResizeObserver){observer=new view.ResizeObserver(()=>{measure();positioner?.update();});observer.observe(anchor);observer.observe(trailing);}
  }catch(cause){destroy();throw cause;}
  return {element:root,input,get open(){return visible;},show,close,focus,reset,refreshFormOwner:bindSubmitRoot,update(patch){
    if(disposed)return;
    const next={...options,...patch},inlineChanged=Boolean(next.inline)!==Boolean(options.inline),valueChanged=next.value!==options.value,alignChanged=next.align!==options.align;
    const grammarChanged=next.draftGrammar!==options.draftGrammar;
    const becameLocked=Boolean(next.disabled||next.readonly)&&!Boolean(options.disabled||options.readonly);
    // Discard pending input before removing or disabling its editable control.
    // Leaving an invalid draft visible in a read-only field would diverge
    // from the committed form value, and could block validation when unlocked.
    if(inlineChanged||becameLocked||valueChanged||grammarChanged){draft=next.value;dirty=false;invalid=false;}
    if(inlineChanged){if(visible||openingRevision===panelRevision)close();else releasePanel();}
    options=next;bindSubmitRoot();
    if((visible||openingRevision===panelRevision)&&options.disabled)close();
    presentation();
    if(options.inline)mountPanel();else if(visible&&alignChanged)position();else positioner?.update();
  },destroy};
}

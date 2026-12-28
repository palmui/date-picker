import {test,expect} from './coverage-fixture.mjs';

const kinds=['shell','calendar','wheel','time','period'];
const topologies=['nested','external-document','external-open','external-closed'];
const locks=['active','disabled-fieldset','first-legend','second-legend','explicit'];

for(const kind of kinds)for(const topology of topologies){
 test(kind+' respects native disabled fieldset and form ownership ('+topology+')',async({page})=>{
  await page.goto('/tests/browser/date-field.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  const rows=await page.evaluate(async({kind,topology,locks})=>{
   const {mountPickerField,mountCalendarDatePickerField,mountDatePickerField,mountTimePickerField,mountPeriodPickerField,parseCivilDate,formatCivilDate}=await import('../../dist/index.js');
   const baseline=kind==='time'?'09:30':kind==='period'?'2026-07':'2026-07-14';
   const changed=kind==='time'?'10:15':kind==='period'?'2026-08':'2026-07-15';
   const validValue=text=>kind==='time'||kind==='period'||kind==='shell'?text:parseCivilDate(text);
   const textValue=value=>typeof value==='string'?value:formatCivilDate(value);
   const results=[];
   function observe(form){
    const records=[];
    const button=document.createElement('button');button.type='submit';form.append(button);
    const other=document.createElement('input');other.name='other';other.value='outside';form.append(other);
    form.addEventListener('submit',event=>{
     const data=new FormData(form);
     records.push({canceled:event.defaultPrevented,submitter:event.submitter===button,picker:data.get('picker'),other:data.get('other')});
     event.preventDefault();
    });
    return {records,submit:()=>form.requestSubmit(button)};
   }
   for(const lock of locks)for(const valid of [true,false]){
    const container=document.createElement('div');document.body.append(container);
    const shadow=topology==='external-open'||topology==='external-closed';
    const tree=shadow?container.attachShadow({mode:topology==='external-open'?'open':'closed'}):container;
    const form=document.createElement('form');form.id='audit-date-owner';tree.append(form);
    const owner=observe(form);
    const wrong=document.createElement('form');tree.append(wrong);const unrelated=observe(wrong);
    let duplicate,outer;
    if(shadow){duplicate=document.createElement('form');duplicate.id=form.id;document.body.append(duplicate);outer=observe(duplicate);}
    const fieldset=document.createElement('fieldset');
    (topology==='nested'?form:tree).append(fieldset);
    const first=document.createElement('legend'),second=document.createElement('legend');
    fieldset.append(first,second);
    const host=document.createElement('div');
    (lock==='first-legend'?first:lock==='second-legend'?second:fieldset).append(host);
    const association=topology==='nested'?{}:{form:form.id};
    const events=[];let parses=0,committed=baseline,field;
    const options={locale:'en',...(kind==='wheel'?{view:'wheel'}:kind==='time'?{minuteStep:15}:kind==='period'?{precision:'month'}:{})};
    const common={...association,name:'picker',label:'Picker',value:validValue(baseline),options,onChange:(value,reason)=>events.push([textValue(value),reason])};
    try{
     if(kind==='shell'){
      field=mountPickerField(host,{...association,name:'picker',label:'Picker',value:baseline,formValue:baseline,dialogLabel:'Picker',clearLabel:'Clear',placeholder:'YYYY-MM-DD',invalidMessage:'Invalid',
       submit(text){parses++;if(text!==changed)return false;committed=text;events.push([text,'input']);field.update({value:text,formValue:text});return true;},
       mountPanel(){throw new Error('The submit seam should not mount a panel');}});
     }else if(kind==='calendar')field=mountCalendarDatePickerField(host,{...common,format:'iso'});
     else if(kind==='wheel')field=mountDatePickerField(host,{...common,format:'iso'});
     else if(kind==='time')field=mountTimePickerField(host,common);
     else field=mountPeriodPickerField(host,common);
     const input=field.element.querySelector('input[type=text]');
     const value=()=>kind==='shell'?committed:textValue(field.value);
     const snapshot=()=>({model:value(),text:input.value,invalid:input.validity.customError,form:new FormData(form).get('picker'),events:events.slice(),parses:kind==='shell'?parses:null});
     const draft=valid?changed:'not a valid date or time';
     input.value=draft;input.dispatchEvent(new Event('input',{bubbles:true}));
     unrelated.submit();outer?.submit();
     const before=snapshot();
     if(lock==='explicit'){
      if(kind==='shell')field.update({disabled:true});
      else field.update({options:{...options,disabled:true}});
     }else if(lock!=='active')fieldset.disabled=true;
     const native={owned:input.form===form,disabled:input.matches(':disabled'),ownDisabled:input.disabled,form:new FormData(form).get('picker')};
     owner.submit();
     const during=snapshot();
     if(lock==='explicit'){
      if(kind==='shell')field.update({disabled:false});
      else field.update({options:{...options,disabled:false}});
     }else fieldset.disabled=false;
     const after=snapshot();
     results.push({lock,valid,baseline,changed,draft,native,before,during,after,owner:owner.records,unrelated:unrelated.records,outer:outer?.records??null});
    }finally{field?.destroy();container.remove();duplicate?.remove();}
   }
   return results;
  },{kind,topology,locks});
  for(const row of rows){
   const {lock,valid,baseline,changed,draft}=row;
   const disabled=['disabled-fieldset','second-legend','explicit'].includes(lock);
   const applied=!disabled&&valid,invalid=!disabled&&!valid;
   const events=applied?[[changed,'input']]:[];
   const model=applied?changed:baseline,text=invalid?draft:model;
   const parses=kind==='shell'?(disabled?0:1):null;
   const unrelated=[{canceled:false,submitter:true,picker:null,other:'outside'}];
   const message=kind+' / '+topology+' / '+lock+' / '+(valid?'valid':'invalid');
   expect.soft(row.unrelated,message).toEqual(unrelated);
   expect.soft(row.outer,message).toEqual(topology.startsWith('external-')&&topology!=='external-document'?unrelated:null);
   expect.soft(row.before,message).toEqual({model:baseline,text:draft,invalid:false,form:baseline,events:[],parses:kind==='shell'?0:null});
   expect.soft(row.native,message).toEqual({owned:true,disabled,ownDisabled:lock==='explicit',form:disabled?null:baseline});
   expect.soft(row.owner,message).toEqual([{canceled:invalid,submitter:true,picker:disabled?null:model,other:'outside'}]);
   expect.soft(row.during,message).toEqual({model,text,invalid,form:disabled?null:model,events,parses});
   expect.soft(row.after,message).toEqual({model,text,invalid,form:model,events,parses});
  }
 });
}

for(const draft of ['2026-07-15','broken']){
 test('disabling a fieldset with a focused '+(draft==='broken'?'invalid':'valid')+' draft does not publish on blur or submit',async({page})=>{
  await page.goto('/tests/browser/field.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  const input=page.getByRole('combobox',{name:'Date'});
  await page.evaluate(()=>{
   const {field}=window.api,form=document.querySelector('#form');
   const fieldset=document.createElement('fieldset');fieldset.id='lock';
   form.append(fieldset);fieldset.append(field.element);field.refreshFormOwner();
   const other=document.createElement('input');other.name='other';other.value='outside';form.append(other);
   const submit=document.createElement('button');submit.type='submit';submit.id='submit';form.append(submit);
  });
  await input.fill(draft);
  await expect(input).toBeFocused();
  await expect(input).toHaveValue(draft);
  const result=await page.evaluate(()=>{
   const {field,events}=window.api,form=document.querySelector('#form'),fieldset=document.querySelector('#lock');
   const submits=[];
   form.addEventListener('submit',event=>{
    const data=new FormData(form);
    submits.push({canceled:event.defaultPrevented,date:data.get('date'),other:data.get('other')});
    event.preventDefault();
   });
   fieldset.disabled=true;
   const disabled=field.input.matches(':disabled');
   form.requestSubmit(document.querySelector('#submit'));
   const whileDisabled={events:events.slice(),invalid:field.input.validity.customError,text:field.input.value};
   fieldset.disabled=false;
   return {disabled,submits,whileDisabled,after:{events:events.slice(),invalid:field.input.validity.customError,text:field.input.value,date:new FormData(form).get('date')}};
  });
  const restored={events:[],invalid:false,text:'2026-07-14'};
  expect(result).toEqual({disabled:true,submits:[{canceled:false,date:null,other:'outside'}],whileDisabled:restored,after:{...restored,date:'2026-07-14'}});
 });
}

test('a previously rejected draft cannot block a form while its fieldset is disabled',async({page})=>{
 await page.goto('/tests/browser/field.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const input=page.getByRole('combobox',{name:'Date'});
 await input.fill('broken');await input.press('Enter');
 await expect(input).toHaveAttribute('aria-invalid','true');
 const result=await page.evaluate(()=>{
  const {field,events}=window.api,form=document.querySelector('#form');
  const fieldset=document.createElement('fieldset');fieldset.disabled=true;
  form.append(fieldset);fieldset.append(field.element);field.refreshFormOwner();
  const other=document.createElement('input');other.name='other';other.value='outside';form.append(other);
  const submit=document.createElement('button');submit.type='submit';form.append(submit);
  const submits=[];
  form.addEventListener('submit',event=>{
   const data=new FormData(form);
   submits.push({canceled:event.defaultPrevented,date:data.get('date'),other:data.get('other')});
   event.preventDefault();
  });
  form.requestSubmit(submit);fieldset.disabled=false;
  return {submits,events,text:field.input.value,invalid:field.input.validity.customError,date:new FormData(form).get('date')};
 });
 expect(result).toEqual({submits:[{canceled:false,date:null,other:'outside'}],events:[],text:'2026-07-14',invalid:false,date:'2026-07-14'});
});

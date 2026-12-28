import {test,expect} from './coverage-fixture.mjs';

for(const kind of ['calendar','time'])for(const topology of ['document','open','closed'])for(const valid of [true,false]){
 test(kind+' immediately submits an existing '+(valid?'valid':'invalid')+' draft after explicit owner refresh ('+topology+')',async({page})=>{
  await page.goto('/tests/browser/date-field.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  const result=await page.evaluate(async({kind,topology,valid})=>{
   const {mountCalendarDatePickerField,mountTimePickerField,parseCivilDate,formatCivilDate}=await import('../../dist/index.js');
   const baseline=kind==='time'?'09:30':'2026-07-14';
   const changed=kind==='time'?'10:15':'2026-07-15';
   const draft=valid?changed:'broken';
   const container=document.createElement('div');document.body.append(container);
   const first=document.createElement('form'),receiving=document.createElement('form'),host=document.createElement('div');
   container.append(first);first.append(host);
   const destination=document.createElement('div');container.append(destination);
   (topology==='document'?destination:destination.attachShadow({mode:topology})).append(receiving);
   const changes=[];
   const text=value=>kind==='time'?value:formatCivilDate(value);
   const common={name:'picker',label:'Picker',onChange:(value,reason)=>changes.push([text(value),reason])};
   const field=kind==='time'?mountTimePickerField(host,{...common,value:baseline,options:{locale:'en',minuteStep:15}})
     :mountCalendarDatePickerField(host,{...common,value:parseCivilDate(baseline),format:'iso',options:{locale:'en'}});
   const input=field.element.querySelector('input[type=text]');
   const submitRecords=[];
   function observe(form,name){
    const button=document.createElement('button');button.type='submit';form.append(button);
    const other=document.createElement('input');other.name='other';other.value=name;form.append(other);
    form.addEventListener('submit',event=>{
     const data=new FormData(form);
     submitRecords.push({owner:name,canceled:event.defaultPrevented,submitter:event.submitter===button,picker:data.get('picker'),other:data.get('other'),model:text(field.value),changes:changes.slice()});
     event.preventDefault();
    });
    return button;
   }
   const fromButton=observe(first,'source'),toButton=observe(receiving,'receiving');
   const interactions=[];
   for(const name of ['focusin','pointerdown','input'])field.element.addEventListener(name,()=>interactions.push(name));
   try{
    // Keep an edit pending without triggering focus or any new edit after the move.
    input.value=draft;input.dispatchEvent(new Event('input',{bubbles:true}));
    const staged={owner:input.form===first,model:text(field.value),text:input.value,invalid:input.validity.customError,form:new FormData(first).get('picker'),changes:changes.slice(),interactions:interactions.slice()};
    interactions.length=0;
    receiving.append(host);
    field.refreshFormOwner();
    const moved={owner:input.form===receiving,model:text(field.value),text:input.value,invalid:input.validity.customError,form:new FormData(receiving).get('picker'),oldForm:new FormData(first).get('picker'),changes:changes.slice(),interactions:interactions.slice()};
    receiving.requestSubmit(toButton);
    const after={model:text(field.value),text:input.value,invalid:input.validity.customError,form:new FormData(receiving).get('picker'),changes:changes.slice()};
    first.requestSubmit(fromButton);
    return {baseline,changed,draft,staged,moved,after,submitRecords};
   }finally{field.destroy();container.remove();}
  },{kind,topology,valid});
  const {baseline,changed,draft}=result;
  const value=valid?changed:baseline,changes=valid?[[changed,'input']]:[];
  expect(result.staged).toEqual({owner:true,model:baseline,text:draft,invalid:false,form:baseline,changes:[],interactions:['input']});
  expect(result.moved).toEqual({owner:true,model:baseline,text:draft,invalid:false,form:baseline,oldForm:null,changes:[],interactions:[]});
  expect(result.submitRecords).toEqual([
   {owner:'receiving',canceled:!valid,submitter:true,picker:value,other:'receiving',model:value,changes},
   {owner:'source',canceled:false,submitter:true,picker:null,other:'source',model:value,changes},
  ]);
  expect(result.after).toEqual({model:value,text:valid?changed:draft,invalid:!valid,form:value,changes});
 });
}

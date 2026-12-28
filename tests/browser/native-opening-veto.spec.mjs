import {test,expect} from './coverage-fixture.mjs';

for(const kind of ['shell','date','calendar','time','period'])for(const veto of [true,false]){
 test(`${kind}: ${veto?'vetoed native opening remains closed and retryable':'ordinary native opening and cleanup'}`,async({page})=>{
  await page.goto('/tests/browser/field.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  const baseline=await page.evaluate(async({kind,veto})=>{
   const api=await import('../../dist/index.js'),form=document.createElement('form'),host=document.createElement('div'),marker=document.createElement('span');
   marker.textContent='keep';host.append(marker);form.append(host);document.body.append(form);
   const changes=[],notifications=[],openings=[],mounted=[],destroyed=[],source=new EventTarget();let deliveries=[],binding;
   const common={name:'value',label:'Opening audit',onChange:(value,reason)=>changes.push(reason)};
   const date={...common,value:new Date(2026,6,14),format:'iso',options:{locale:'en',now:()=>new Date(2026,6,14)}};
   if(kind==='shell')binding=api.mountPickerField(host,{...common,value:'2026-07-14',formValue:'2026-07-14',dialogLabel:'Choose',clearLabel:'Clear',placeholder:'YYYY-MM-DD',invalidMessage:'Invalid',submit(){changes.push('submit');return true;},
    onOpenChange(open){notifications.push(open);},mountPanel(content){
     const id=mounted.length+1,button=document.createElement('button');button.type='button';button.textContent='Panel '+id;content.append(button);mounted.push({id,content});
     const receive=()=>deliveries.push(id);source.addEventListener('probe',receive);
     return {focus(){button.focus();},destroy(){destroyed.push(id);source.removeEventListener('probe',receive);button.remove();}};
    }});
   else if(kind==='calendar')binding=api.mountCalendarDatePickerField(host,date);
   else if(kind==='date')binding=api.mountDatePickerField(host,{...date,options:{...date.options,view:'wheel'}});
   else if(kind==='time')binding=api.mountTimePickerField(host,{...common,value:'09:30',options:{locale:'en',minuteStep:15}});
   else binding=api.mountPeriodPickerField(host,{...common,value:'2026-07',options:{locale:'en',precision:'month',min:'2026-01',max:'2026-12'}});
   const root=binding.element,input=root.querySelector('[role="combobox"]'),toggle=root.querySelector('button[aria-haspopup="dialog"]');root.dataset.openingAudit='true';
   root.addEventListener('beforetoggle',event=>{
    if(event.newState!=='open')return;
    if(veto&&!openings.length)event.preventDefault();
    openings.push({trusted:event.isTrusted,cancelable:event.cancelable,canceled:event.defaultPrevented,open:binding.open,expanded:input.getAttribute('aria-expanded'),notifications:notifications.slice()});
   },true);
   function snapshot(){
    const popup=root.querySelector('[popover]'),controls=input.getAttribute('aria-controls'),active=document.activeElement;
    deliveries=[];source.dispatchEvent(new Event('probe'));
    return {connected:root.isConnected,open:binding.open,expanded:input.getAttribute('aria-expanded'),toggleExpanded:toggle.getAttribute('aria-expanded'),controls,controlsMatch:Boolean(popup&&controls===popup.id&&toggle.getAttribute('aria-controls')===popup.id),
     popup:Boolean(popup),nativeOpen:popup?.matches(':popover-open')??false,focus:active===input?'input':popup?.contains(active)?'panel':'other',inputValue:input.value,form:new FormData(form).get('value'),changes:changes.slice(),
     notifications:notifications.slice(),openings:openings.slice(),mounted:mounted.map(({id,content})=>({id,connected:content.isConnected,children:content.childElementCount})),destroyed:destroyed.slice(),deliveries:deliveries.slice(),marker:marker.parentNode===host};
   }
   window.openingAudit={binding,snapshot,dispose(){binding.destroy();binding.destroy();binding.show();return snapshot();}};
   return snapshot();
  },{kind,veto});
  const input=page.locator('[data-opening-audit] [role="combobox"]');
  const read=()=>page.evaluate(()=>window.openingAudit.snapshot());
  const unchanged={inputValue:baseline.inputValue,form:baseline.form,changes:[],marker:true};
  const closed={open:false,expanded:'false',toggleExpanded:'false',controls:null,controlsMatch:false,popup:false,nativeOpen:false,...unchanged};
  const opened={open:true,expanded:'true',toggleExpanded:'true',controlsMatch:true,popup:true,nativeOpen:true,...unchanged};
  await input.press('ArrowDown');
  const first=await read();
  expect(first.openings).toHaveLength(1);
  expect(first.openings[0]).toMatchObject({trusted:true,cancelable:true,canceled:veto});
  if(veto){
   expect(first).toMatchObject({...closed,focus:'input',notifications:[],deliveries:[]});
   expect(first.openings[0]).toMatchObject({open:false,expanded:'false',notifications:[]});
   if(kind==='shell')expect(first).toMatchObject({mounted:[{id:1,connected:false,children:0}],destroyed:[1]});
   // A direct public retry must work without an intervening close/reset.
   await page.evaluate(()=>window.openingAudit.binding.show());
   const retried=await read();expect(retried).toMatchObject(opened);
   expect(retried.openings).toHaveLength(2);expect(retried.openings[1]).toMatchObject({trusted:true,cancelable:true,canceled:false});
   if(kind==='shell')expect(retried).toMatchObject({notifications:[true],mounted:[{id:1,connected:false,children:0},{id:2,connected:true,children:1}],destroyed:[1],deliveries:[2]});
  }else{
   expect(first).toMatchObject(opened);
   if(kind==='shell')expect(first).toMatchObject({focus:'panel',notifications:[true],mounted:[{id:1,connected:true,children:1}],destroyed:[],deliveries:[1]});
  }
  await page.evaluate(()=>window.openingAudit.binding.close());
  const retired=await read();expect(retired).toMatchObject({...closed,deliveries:[]});
  if(kind==='shell')expect(retired).toMatchObject({notifications:[true,false],destroyed:veto?[1,2]:[1]});
  const final=await page.evaluate(()=>window.openingAudit.dispose());
  expect(final).toMatchObject({connected:false,open:false,popup:false,nativeOpen:false,form:null,changes:[],deliveries:[],marker:true});
  expect(final.openings).toEqual(retired.openings);expect(final.destroyed).toEqual(retired.destroyed);expect(final.notifications).toEqual(retired.notifications);
 });
}

test('ordinary fallback opening when native Popover methods are absent',async({page})=>{
 await page.goto('/tests/browser/field.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const result=await page.evaluate(async()=>{
  const {mountPickerField}=await import('../../dist/index.js'),host=document.createElement('div'),notifications=[],lifetime=[];
  document.body.append(host);let field;
  try{
   field=mountPickerField(host,{label:'Fallback',value:'',dialogLabel:'Choose',clearLabel:'Clear',placeholder:'YYYY-MM-DD',invalidMessage:'Invalid',submit:()=>true,onOpenChange:open=>notifications.push(open),
    mountPanel(content){
     const popup=content.parentElement;
     // Emulate the missing native methods and the absence of the UA's native
     // closed-popover display rule, without replacing the picker or positioner.
     Object.defineProperties(popup,{showPopover:{value:undefined},hidePopover:{value:undefined}});popup.style.display='block';
     const button=document.createElement('button');button.textContent='Fallback panel';content.append(button);lifetime.push('mount');
     return {focus(){button.focus();},destroy(){lifetime.push('destroy');button.remove();}};
    }});
   field.show(true);
   const popup=field.element.querySelector('[popover]'),opened={open:field.open,expanded:field.input.getAttribute('aria-expanded'),nativeOpen:popup?.matches(':popover-open'),visible:popup?.style.visibility,focus:popup?.contains(document.activeElement),controls:field.input.getAttribute('aria-controls')===popup?.id,notifications:notifications.slice(),lifetime:lifetime.slice()};
   field.close();const closed={open:field.open,expanded:field.input.getAttribute('aria-expanded'),popup:popup?.isConnected,notifications:notifications.slice(),lifetime:lifetime.slice()};
   return {opened,closed};
  }finally{field?.destroy();host.remove();}
 });
 expect(result).toEqual({opened:{open:true,expanded:'true',nativeOpen:false,visible:'visible',focus:true,controls:true,notifications:[true],lifetime:['mount']},closed:{open:false,expanded:'false',popup:false,notifications:[true,false],lifetime:['mount','destroy']}});
});

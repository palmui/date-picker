import {test,expect} from './coverage-fixture.mjs';

test.beforeEach(async({page})=>{
 await page.goto('/tests/browser/date-field.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 await page.getByRole('combobox',{name:'Range'}).press('ArrowDown');
 await expect(page.getByRole('dialog',{name:'Date picker'})).toBeVisible();
});

const empty={start:null,end:null,form:'',events:[],open:false};
const committed={start:8,end:14,form:'2026-07-08/2026-07-14',events:[['2026-07-08','2026-07-14','select']],open:false};
const state=page=>page.evaluate(()=>{
 const {range,events}=window.api,v=range.value,popup=range.element.querySelector('[popover]');
 return {start:v.start?.getDate()??null,end:v.end?.getDate()??null,form:new FormData(document.querySelector('#form')).get('range'),events,open:range.open,
  expanded:range.element.querySelector('[role="combobox"]').getAttribute('aria-expanded'),nativeOpen:popup?.matches(':popover-open')??false,
  pressed:range.element.querySelector('button[aria-pressed="true"]')?.textContent??null,
  summary:range.element.querySelector('.palm-ui-date-picker__range-footer > span')?.textContent??null};
});
const clickRecord=async(control,veto)=>control.evaluate((node,veto)=>{
 window.footerClicks=[];
 node.addEventListener('click',event=>{
  if(veto)event.preventDefault();
  window.footerClicks.push({trusted:event.isTrusted,cancelable:event.cancelable,canceled:event.defaultPrevented});
 },{capture:true,once:true});
},veto);
const activate=(control,method)=>method==='keyboard'?control.press('Enter'):control.click();
const expectedClosed=base=>({...base,expanded:'false',nativeOpen:false,pressed:null,summary:null});

for(const method of ['mouse','keyboard']){
 for(const action of ['Apply','Cancel'])for(const veto of [true,false]){
  test(`${method} ${veto?'vetoed':'ordinary'} ${action} preserves range confirmation contract`,async({page})=>{
   const preset=page.getByRole('button',{name:'Last 7 days',exact:true});
   await preset.click();await expect(preset).toHaveAttribute('aria-pressed','true');
   const control=page.getByRole('button',{name:action,exact:true});await expect(control).toBeEnabled();
   const draft=await state(page);
   expect(draft).toMatchObject({...empty,open:true,expanded:'true',nativeOpen:true,pressed:'Last 7 days'});
   expect(draft.summary).toContain('2026-07-08');expect(draft.summary).toContain('2026-07-14');
   await clickRecord(control,veto);await activate(control,method);
   expect(await page.evaluate(()=>window.footerClicks)).toEqual([{trusted:true,cancelable:true,canceled:veto}]);
   if(veto){
    expect(await state(page)).toEqual(draft);
    await expect(control).toBeEnabled();await expect(preset).toHaveAttribute('aria-pressed','true');
    // The same staged draft can be applied or discarded after a veto.
    await activate(control,method);
   }
   expect(await state(page)).toEqual(expectedClosed(action==='Apply'?committed:empty));
   // Cancel really discarded the draft; Apply retained only the committed range.
   await page.getByRole('combobox',{name:'Range'}).press('ArrowDown');
   if(action==='Cancel')await expect(page.getByRole('button',{name:'Apply',exact:true})).toBeDisabled();
   else await expect(page.getByRole('button',{name:'Last 7 days',exact:true})).toHaveAttribute('aria-pressed','true');
  });
 }
 test(`${method} vetoed preset does not stage a draft`,async({page})=>{
  const preset=page.getByRole('button',{name:'Last 7 days',exact:true}),before=await state(page);
  await clickRecord(preset,true);await activate(preset,method);
  expect(await page.evaluate(()=>window.footerClicks)).toEqual([{trusted:true,cancelable:true,canceled:true}]);
  expect(await state(page)).toEqual(before);
  await expect(page.getByRole('button',{name:'Apply',exact:true})).toBeDisabled();
  await activate(preset,method);await expect(preset).toHaveAttribute('aria-pressed','true');
  await expect(page.getByRole('button',{name:'Apply',exact:true})).toBeEnabled();
 });
}

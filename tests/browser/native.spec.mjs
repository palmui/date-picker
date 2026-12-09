import {test,expect} from './coverage-fixture.mjs';

test('native engine adapters forward initial configuration and own independent host subtrees',async({page})=>{
 await page.goto('/tests/browser/fixture.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const result=await page.evaluate(()=>{
  const {calendar,wheel,time,period}=window.api,host=document.getElementById('host'),keep=document.getElementById('keep');
  const bindings=[calendar,wheel,time,period],roots=bindings.map(binding=>binding.element);
  const localDate=value=>[value.getFullYear(),value.getMonth()+1,value.getDate()];
  const state=()=>[localDate(calendar.widget.value),localDate(wheel.widget.value),time.widget.value,period.widget.value];
  const initial={values:state(),owned:roots.every(root=>root.parentNode===host&&root.classList.contains('palm-ui-date-picker')&&root.childElementCount>0),distinct:new Set(roots).size,hostChildren:host.childElementCount};
  time.destroy();time.destroy();
  const afterTime={removed:!time.element.isConnected,others:[calendar,wheel,period].every(binding=>binding.element.parentNode===host&&roots.includes(binding.element)),keep:host.firstChild===keep,
    values:[localDate(calendar.widget.value),localDate(wheel.widget.value),period.widget.value],hostChildren:host.childElementCount};
  for(const binding of [calendar,wheel,period]){binding.destroy();binding.destroy();}
  return {initial,afterTime,clean:host.childElementCount===1&&host.firstChild===keep,detached:roots.every(root=>!root.isConnected)};
 });
 expect(result).toEqual({initial:{values:[[2026,7,14],[2026,7,14],'09:30','2026-07'],owned:true,distinct:4,hostChildren:5},
  afterTime:{removed:true,others:true,keep:true,values:[[2026,7,14],[2026,7,14],'2026-07'],hostChildren:4},clean:true,detached:true});
 await expect(page.locator('.palm-ui-date-picker')).toHaveCount(0);await expect(page.locator('#keep')).toHaveText('Keep');
});

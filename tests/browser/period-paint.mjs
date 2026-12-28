import {expect} from './coverage-fixture.mjs';

export const periodCell=(page,value)=>page.locator(`.sdp-period__cell[value="${value}"]`);
export const readPeriod=page=>page.evaluate(()=>window.periodPaint.read());

export async function setupPeriod(page,{precision,palette,theme='midnight',value,now=[2026,6,14]}){
 await page.emulateMedia({forcedColors:palette==='ordinary'?'none':'active',colorScheme:palette==='forced-dark'?'dark':'light',reducedMotion:'reduce'});
 await page.clock.setFixedTime(new Date(Date.UTC(...now,12)));
 await page.goto('/tests/browser/text-fields.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 await page.evaluate(async({precision,theme,value})=>{
  window.api.time.destroy();window.api.period.destroy();document.documentElement.dataset.palmTheme=theme;
  const {mountPeriodPickerField}=await import('../../dist/index.js');
  const before=document.createElement('button'),after=document.createElement('button'),host=document.createElement('div'),form=document.querySelector('#form');
  before.type=after.type='button';before.textContent='Before periods';after.textContent='After periods';host.style.width='480px';form.append(before,host,after);
  const events=[];
  const binding=mountPeriodPickerField(host,{name:'period',label:'Inline period',value,options:{precision,locale:'en-US',view:'calendar',inline:true,min:precision==='month'?'2020-01':'2020',max:precision==='month'?'2031-12':'2031'},onChange:(value,reason)=>events.push([value,reason])});
  window.periodPaint={read:()=>({value:binding.value,form:new FormData(form).get('period'),events:events.slice()})};
 },{precision,theme,value});
 await page.evaluate(()=>document.fonts.ready);
 await page.getByRole('button',{name:'Before periods',exact:true}).click();
 await page.mouse.move(1,1);
 expect(await page.evaluate(()=>matchMedia('(forced-colors: active)').matches)).toBe(palette!=='ordinary');
}

export async function focusPeriod(page,value){
 const cell=periodCell(page,value);
 for(let i=0;i<12;i++){
  await page.keyboard.press('Tab');
  if(await cell.evaluate(el=>el===document.activeElement))break;
 }
 await expect(cell).toBeFocused();
 expect(await cell.evaluate(el=>el.matches(':focus-visible'))).toBe(true);
}

export async function leavePeriod(page){
 for(let i=0;i<12;i++){
  await page.keyboard.press('Tab');
  if(await page.getByRole('button',{name:'After periods',exact:true}).evaluate(el=>el===document.activeElement))break;
 }
 await expect(page.getByRole('button',{name:'After periods',exact:true})).toBeFocused();
}

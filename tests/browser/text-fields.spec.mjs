import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/text-fields.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('time validates minute steps and commits normalized value to the form',async({page})=>{
 const input=page.getByRole('combobox',{name:'Time'});await input.fill('09:31');await input.press('Enter');await expect(input).toHaveAttribute('aria-invalid','true');
 expect(await page.evaluate(()=>({value:window.api.time.value,form:new FormData(document.querySelector('#form')).get('time'),events:window.api.events}))).toEqual({value:'09:30',form:'09:30',events:[]});
 expect(await input.evaluate(el=>el.validity.customError)).toBe(true);
 await input.fill('9:45');await input.press('Enter');await expect(input).toHaveValue('09:45');
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('time'))).toBe('09:45');
 await input.press('ArrowDown');await expect(page.getByRole('dialog',{name:'Time picker'})).toBeVisible();await page.keyboard.press('Escape');await expect(input).toBeFocused();
 await page.getByRole('button',{name:'Clear time'}).click();await expect(input).toHaveValue('');
 expect(await page.evaluate(()=>({value:window.api.time.value,form:new FormData(document.querySelector('#form')).get('time'),events:window.api.events}))).toEqual({value:null,form:'',events:[['09:45','input'],[null,'clear']]});
 expect(await input.evaluate(el=>el.checkValidity())).toBe(true);
});
test('period validation, precision switching and silent external values',async({page})=>{
 const input=page.getByRole('combobox',{name:'Period'});await input.fill('2027-01');await input.press('Enter');await expect(input).toHaveAttribute('aria-invalid','true');
 expect(await page.evaluate(()=>({value:window.api.period.value,form:new FormData(document.querySelector('#form')).get('period'),events:window.api.events}))).toEqual({value:'2026-07',form:'2026-07',events:[]});
 await input.fill('2026-10');await input.press('Enter');await expect(input).toHaveValue('2026-10');
 await page.evaluate(()=>window.api.period.update({value:'2026',options:{locale:'en',precision:'year',inline:true}}));
 await expect(input).toHaveCount(0);
 expect(await page.evaluate(()=>({value:window.api.period.value,form:new FormData(document.querySelector('#form')).get('period')}))).toEqual({value:'2026',form:'2026'});
 expect(await page.evaluate(()=>window.api.events)).toEqual([['2026-10','input']]);
 await page.evaluate(()=>{window.api.time.destroy();window.api.period.destroy();});await expect(page.locator('.palm-ui-date-picker')).toHaveCount(0);await expect(page.locator('#keep')).toHaveText('Keep');
});

test('native form reset restores time and period baseline, validation, and hidden form values',async({page})=>{
 const time=page.getByRole('combobox',{name:'Time'}),period=page.getByRole('combobox',{name:'Period'});
 await time.fill('10:45');await time.press('Enter');
 await period.fill('2026-10');await period.press('Enter');
 await time.fill('09:31');await time.press('Enter');await expect(time).toHaveAttribute('aria-invalid','true');
 await page.evaluate(()=>document.querySelector('#form').reset());
 await expect(time).toHaveValue('09:30');await expect(time).not.toHaveAttribute('aria-invalid');
 await expect(period).toHaveValue('2026-07');
 expect(await page.evaluate(()=>Object.fromEntries(new FormData(document.querySelector('#form'))))).toEqual({time:'09:30',period:'2026-07'});
 expect(await page.evaluate(()=>window.api.events)).toEqual([['10:45','input'],['2026-10','input'],['09:30','reset'],['2026-07','reset']]);
 await page.evaluate(()=>{window.api.period.update({value:'2026-11',options:{locale:'en',precision:'month',inline:true}});document.querySelector('#form').reset()});
 await expect.poll(()=>page.evaluate(()=>window.api.period.value)).toBe('2026-07');
 expect(await page.evaluate(()=>({form:new FormData(document.querySelector('#form')).get('period'),events:window.api.events}))).toEqual({form:'2026-07',events:[['10:45','input'],['2026-10','input'],['09:30','reset'],['2026-07','reset'],['2026-07','reset']]});
});

test('external values obey time step and period bounds before a panel is opened',async({page})=>{
 const result=await page.evaluate(()=>{
   const {time,period}=window.api;
   time.update({value:'09:31'});
   let rejected=false;
   try{period.update({value:'2027-01'});}catch(error){rejected=error instanceof RangeError;}
   const data=new FormData(document.querySelector('#form'));
   return {time:time.value,period:period.value,formTime:data.get('time'),formPeriod:data.get('period'),rejected,events:window.api.events};
 });
 expect(result).toEqual({time:'09:30',period:'2026-07',formTime:'09:30',formPeriod:'2026-07',rejected:true,events:[]});
});
test('committing the same valid value does not emit a duplicate change',async({page})=>{
 const input=page.getByRole('combobox',{name:'Time'});
 await input.fill('09:30');await input.press('Enter');
 expect(await page.evaluate(()=>window.api.events)).toEqual([]);
});


test('closed period fields reject invalid empty configuration without mutating state',async({page})=>{
 await page.goto('/tests/browser/text-fields.html');
 await page.waitForFunction(()=>document.body.dataset.ready==='true');
 const result=await page.evaluate(()=>{
  const {period}=window.api;
  period.update({value:null});
  const errors=[];
  for(const options of [{precision:'day'},{locale:'en_US'},{view:'invalid'}]){
   try{period.update({options});errors.push(false);}catch(error){errors.push(error instanceof RangeError);}
  }
  return {errors,value:period.value,form:new FormData(document.querySelector('#form')).get('period')};
 });
 expect(result).toEqual({errors:[true,true,true],value:null,form:''});
});

test('form reset falls back to empty when a calendar-period baseline is no longer available',async({page})=>{
 const period=page.getByRole('combobox',{name:'Period'});
 await page.evaluate(()=>window.api.period.update({value:'2026-10',options:{locale:'en',precision:'month',min:'2026-09',max:'2026-12'}}));
 await expect(period).toHaveValue('2026-10');
 await page.evaluate(()=>document.querySelector('#form').reset());
 await expect(period).toHaveValue('');
 expect(await page.evaluate(()=>({value:window.api.period.value,form:new FormData(document.querySelector('#form')).get('period'),events:window.api.events}))).toEqual({value:null,form:'',events:[[null,'reset']]});
 await period.fill('2026-09');await period.press('Enter');
 expect(await page.evaluate(()=>({value:window.api.period.value,form:new FormData(document.querySelector('#form')).get('period'),events:window.api.events}))).toEqual({value:'2026-09',form:'2026-09',events:[[null,'reset'],['2026-09','input']]});
});

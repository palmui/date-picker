import {test,expect} from './coverage-fixture.mjs';
test('calendar-specific facade preserves formatting, accessibility, Today reason and form values',async({page})=>{
 await page.goto('/tests/browser/calendar-field.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const input=page.getByRole('combobox',{name:'Calendar'});
 await expect(input).toHaveAttribute('id','custom-calendar');await expect(input).toHaveValue('single:14');
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('date'))).toBe('2026-07-14');
 const original=await input.elementHandle();
 try{
 await input.press('ArrowDown');const dialog=page.getByRole('dialog',{name:'Date picker'});await expect(dialog).toBeVisible();
 await expect(input).toHaveAttribute('aria-controls',await dialog.getAttribute('id'));
 await dialog.getByRole('button',{name:'Today',exact:true}).click();
 await expect(input).toHaveValue('2026-07-15');
 expect(await input.evaluate((node,initial)=>node===initial,original)).toBe(true);
 await expect(input).toBeFocused();await expect(input).toHaveAttribute('aria-expanded','false');await expect(input).not.toHaveAttribute('aria-controls');
 expect(await page.evaluate(()=>window.api.events)).toEqual([[15,'today']]);
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('date'))).toBe('2026-07-15');
 await page.evaluate(()=>window.api.calendar.update({value:new Date(2026,6,16),options:{locale:'en'}}));
 await expect(input).toHaveValue('2026-07-16');
 expect(await page.evaluate(()=>({day:window.api.calendar.value.getDate(),form:new FormData(document.querySelector('#form')).get('date'),events:window.api.events}))).toEqual({day:16,form:'2026-07-16',events:[[15,'today']]});
 await page.evaluate(()=>{window.api.calendar.destroy();window.api.calendar.destroy();});
 await expect(input).toHaveCount(0);await expect(page.locator('#keep')).toHaveText('Keep');
 expect(await original.evaluate(node=>node.isConnected)).toBe(false);
 }finally{await original.dispose();}
});

test('calendar facade preserves committed user selections across configuration-only updates',async({page})=>{
 await page.goto('/tests/browser/calendar-field.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const input=page.getByRole('combobox',{name:'Calendar'});
 await input.focus();await input.press('ArrowDown');await page.getByRole('button',{name:'Today',exact:true}).click();
 await page.evaluate(()=>window.api.calendar.update({label:'Changed'}));
 const renamed=page.getByRole('combobox',{name:'Changed'});
 await renamed.focus();await expect(renamed).toHaveValue('2026-07-15');
 expect(await page.evaluate(()=>({day:window.api.calendar.value.getDate(),form:new FormData(document.querySelector('#form')).get('date'),events:window.api.events}))).toEqual({day:15,form:'2026-07-15',events:[[15,'today']]});
 await page.evaluate(()=>{window.api.calendar.update({value:new Date(2026,6,20)});window.api.calendar.update({label:'Changed again'});});
 const changed=page.getByRole('combobox',{name:'Changed again'});
 await changed.focus();await expect(changed).toHaveValue('2026-07-20');
 expect(await page.evaluate(()=>({day:window.api.calendar.value.getDate(),form:new FormData(document.querySelector('#form')).get('date'),events:window.api.events}))).toEqual({day:20,form:'2026-07-20',events:[[15,'today']]});
 await page.evaluate(()=>{const value=window.api.calendar.value;value.setDate(1);});
 expect(await page.evaluate(()=>window.api.calendar.value.getDate())).toBe(20);
});

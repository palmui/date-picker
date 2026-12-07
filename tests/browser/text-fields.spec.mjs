import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/text-fields.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('time validates minute steps and commits normalized value to the form',async({page})=>{
 const input=page.getByRole('combobox',{name:'Time'});await input.fill('09:31');await input.press('Enter');await expect(input).toHaveAttribute('aria-invalid','true');
 await input.fill('9:45');await input.press('Enter');await expect(input).toHaveValue('09:45');
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('time'))).toBe('09:45');
 await input.press('ArrowDown');await expect(page.getByRole('dialog',{name:'Time picker'})).toBeVisible();await page.keyboard.press('Escape');await expect(input).toBeFocused();
 await page.getByRole('button',{name:'Clear time'}).click();await expect(input).toHaveValue('');
 expect(await page.evaluate(()=>window.api.events)).toEqual([['09:45','input'],[null,'clear']]);
});
test('period validation, precision switching and silent external values',async({page})=>{
 const input=page.getByRole('combobox',{name:'Period'});await input.fill('2027-01');await input.press('Enter');await expect(input).toHaveAttribute('aria-invalid','true');
 await input.fill('2026-10');await input.press('Enter');await expect(input).toHaveValue('2026-10');
 await page.evaluate(()=>window.api.period.update({value:'2026',options:{locale:'en',precision:'year',inline:true}}));
 await expect(input).toHaveCount(0);expect(await page.evaluate(()=>window.api.period.value)).toBe('2026');
 expect(await page.evaluate(()=>window.api.events)).toEqual([['2026-10','input']]);
 await page.evaluate(()=>{window.api.time.destroy();window.api.period.destroy();});await expect(page.locator('.palm-ui-date-picker')).toHaveCount(0);await expect(page.locator('#keep')).toHaveText('Keep');
});

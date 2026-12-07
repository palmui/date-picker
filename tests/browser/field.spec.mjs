import {test,expect} from '@playwright/test';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/field.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('text input, invalid draft, escape, form serialization and keyboard popup focus',async({page})=>{
 const input=page.getByRole('combobox',{name:'Date'});await expect(input).toHaveValue('2026-07-14');
 await input.focus();await input.fill('broken');await input.press('Enter');await expect(input).toHaveAttribute('aria-invalid','true');await expect(page.locator('.palm-ui-field__error')).toHaveText('Invalid date');
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('date'))).toBe('2026-07-14');
 await input.press('Escape');await expect(input).toHaveValue('2026-07-14');
 await input.press('ArrowDown');await expect(page.getByRole('dialog',{name:'Choose date'})).toBeVisible();await expect(page.getByRole('button',{name:'Calendar'})).toBeFocused();
 await page.keyboard.press('Escape');await expect(input).toBeFocused();await expect(page.getByRole('dialog')).toHaveCount(0);
 await input.fill('2026-07-20');await input.press('Enter');expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('date'))).toBe('2026-07-20');
 await page.getByRole('button',{name:'Clear date'}).click();await expect(input).toHaveValue('');
 expect(await page.evaluate(()=>window.api.events)).toEqual(['2026-07-20','']);
});
test('inline transition, silent updates, readonly and teardown',async({page})=>{
 const input=page.getByRole('combobox',{name:'Date'});
 await input.press('ArrowDown');await expect(page.getByRole('dialog')).toBeVisible();
 await page.evaluate(()=>window.api.field.update({inline:true}));await expect(input).toHaveCount(0);await expect(page.getByRole('button',{name:'Calendar'})).toBeVisible();
 await page.evaluate(()=>window.api.field.update({inline:false,readonly:true,value:'2026-08-01'}));await expect(input).toHaveAttribute('readonly','');await expect(input).toHaveValue('2026-08-01');
 await expect(page.getByRole('button',{name:'Clear date'})).toHaveCount(0);
 expect(await page.evaluate(()=>window.api.events)).toEqual([]);
 await page.evaluate(()=>{window.api.field.destroy();window.api.field.destroy();});await expect(input).toHaveCount(0);await expect(page.locator('#keep')).toHaveText('Keep');
 expect(await page.evaluate(()=>window.api.panels)).toEqual(['mount','destroy','mount','destroy']);
});

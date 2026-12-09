import {test,expect} from './coverage-fixture.mjs';
test('native engine adapters mount all four families, preserve values and clean up their own hosts',async({page})=>{
 await page.goto('/tests/browser/fixture.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');await expect(page.locator('.palm-ui-date-picker')).toHaveCount(4);
 expect(await page.evaluate(()=>[window.api.calendar.widget.value.getDate(),window.api.wheel.widget.value.getDate(),window.api.time.widget.value,window.api.period.widget.value])).toEqual([14,14,'09:30','2026-07']);
 await page.evaluate(()=>{window.api.time.widget.setValue('10:45');});expect(await page.evaluate(()=>window.api.time.widget.value)).toBe('10:45');
 await page.evaluate(()=>{for(const binding of Object.values(window.api)){binding.destroy();binding.destroy();}});
 await expect(page.locator('.palm-ui-date-picker')).toHaveCount(0);await expect(page.locator('#keep')).toHaveText('Keep');
});

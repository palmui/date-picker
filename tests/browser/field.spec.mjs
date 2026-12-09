import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/field.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('text input, invalid draft, escape, form serialization and keyboard popup focus',async({page})=>{
 const input=page.getByRole('combobox',{name:'Date'});await expect(input).toHaveValue('2026-07-14');
 await input.focus();await input.fill('broken');await input.press('Enter');await expect(input).toHaveAttribute('aria-invalid','true');
 const error=page.locator('.palm-ui-field__error');await expect(error).toHaveText('Invalid date');
 await expect(input).toHaveAttribute('aria-describedby',await error.getAttribute('id'));
 expect(await input.evaluate(el=>({invalid:el.validity.customError,valid:el.checkValidity()}))).toEqual({invalid:true,valid:false});
 expect(await page.evaluate(()=>({value:new FormData(document.querySelector('#form')).get('date'),events:window.api.events}))).toEqual({value:'2026-07-14',events:[]});
 await input.press('Escape');await expect(input).toHaveValue('2026-07-14');
 await expect(error).toHaveCount(0);await expect(input).not.toHaveAttribute('aria-describedby');
 expect(await input.evaluate(el=>el.checkValidity())).toBe(true);
 await input.press('ArrowDown');const dialog=page.getByRole('dialog',{name:'Choose date'});await expect(dialog).toBeVisible();await expect(page.getByRole('button',{name:'Calendar'})).toBeFocused();
 const popup=await dialog.elementHandle();
 try{
  await expect(input).toHaveAttribute('aria-expanded','true');await expect(input).toHaveAttribute('aria-controls',await dialog.getAttribute('id'));
  expect(await dialog.evaluate(el=>el.matches(':popover-open'))).toBe(true);
  await page.keyboard.press('Escape');await expect(input).toBeFocused();await expect(dialog).toHaveCount(0);
  await expect(input).toHaveAttribute('aria-expanded','false');await expect(input).not.toHaveAttribute('aria-controls');
  expect(await popup.evaluate(el=>el.isConnected)).toBe(false);
  expect(await page.evaluate(()=>window.api.panels)).toEqual(['mount','destroy']);
 }finally{await popup.dispose();}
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

test('requestSubmit commits the focused draft before form listeners read it',async({page})=>{
 const input=page.getByRole('combobox',{name:'Date'});
 await input.click();await input.fill('2026-09-10');
 const result=await page.evaluate(()=>{
   const form=document.querySelector('#form'),accepted=[];
   form.addEventListener('submit',event=>{if(!event.defaultPrevented)accepted.push(new FormData(form).get('date'));event.preventDefault();});
   form.requestSubmit();return {accepted,events:window.api.events};
 });
 expect(result).toEqual({accepted:['2026-09-10'],events:['2026-09-10']});
});
test('requestSubmit prevents submission of an invalid uncommitted draft',async({page})=>{
 const input=page.getByRole('combobox',{name:'Date'});
 await input.click();await input.fill('invalid');
 const result=await page.evaluate(()=>{
   const form=document.querySelector('#form'),submissions=[];
   form.addEventListener('submit',event=>{submissions.push({prevented:event.defaultPrevented,value:new FormData(form).get('date')});event.preventDefault();});
   form.requestSubmit();window.submissions=submissions;
   return {submissions,value:new FormData(form).get('date'),events:window.api.events};
 });
 expect(result).toEqual({submissions:[{prevented:true,value:'2026-07-14'}],value:'2026-07-14',events:[]});
 await expect(input).toHaveAttribute('aria-invalid','true');
 expect(await input.evaluate(el=>el.validity.customError)).toBe(true);
 await input.fill('2026-09-11');
 await page.evaluate(()=>document.querySelector('#form').requestSubmit());
 expect(await page.evaluate(()=>({submissions:window.submissions,events:window.api.events}))).toEqual({submissions:[{prevented:true,value:'2026-07-14'},{prevented:false,value:'2026-09-11'}],events:['2026-09-11']});
 await expect(input).not.toHaveAttribute('aria-invalid');
});
test('submission follows external form ownership and releases its listener',async({page})=>{
 const input=page.getByRole('combobox',{name:'Date'});
 await page.evaluate(()=>{
   const external=document.createElement('form');external.id='external';document.body.append(external);
   window.api.field.update({form:'external'});
   window.accepted=[];external.addEventListener('submit',event=>{if(!event.defaultPrevented)window.accepted.push(new FormData(external).get('date'));event.preventDefault();});
 });
 await input.fill('2026-10-11');
 await page.evaluate(()=>document.querySelector('#external').requestSubmit());
 expect(await page.evaluate(()=>window.accepted)).toEqual(['2026-10-11']);
 await page.evaluate(()=>{window.api.field.destroy();document.querySelector('#external').requestSubmit();});
 expect(await page.evaluate(()=>window.accepted)).toEqual(['2026-10-11',null]);
});

test('locking a field or switching to inline discards pending and invalid text',async({page})=>{
 const input=page.getByRole('combobox',{name:'Date'});
 await input.fill('broken');await input.press('Enter');await expect(input).toHaveAttribute('aria-invalid','true');
 await page.evaluate(()=>window.api.field.update({readonly:true}));
 await expect(input).toHaveValue('2026-07-14');await expect(input).not.toHaveAttribute('aria-invalid','true');
 await page.evaluate(()=>window.api.field.update({readonly:false}));
 expect(await input.evaluate(node=>node.validity.valid)).toBe(true);
 await input.fill('2026-07-20');
 await page.evaluate(()=>window.api.field.update({disabled:true}));
 await expect(input).toHaveValue('2026-07-14');
 await page.evaluate(()=>window.api.field.update({disabled:false}));
 await input.fill('2026-07-21');
 await page.evaluate(()=>{window.api.field.update({inline:true});window.api.field.update({inline:false});});
 await expect(input).toHaveValue('2026-07-14');
 expect(await page.evaluate(()=>({value:new FormData(document.querySelector('#form')).get('date'),events:window.api.events}))).toEqual({value:'2026-07-14',events:[]});
});

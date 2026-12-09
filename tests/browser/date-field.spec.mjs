import {test,expect} from './coverage-fixture.mjs';
test.beforeEach(async({page})=>{await page.goto('/tests/browser/date-field.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');});
test('date field rejects invalid date, commits form value and supports a calendar-time inline switch',async({page})=>{
 const input=page.getByRole('combobox',{name:'Date'});await input.fill('2026-02-31');await input.press('Enter');await expect(input).toHaveAttribute('aria-invalid','true');
 expect(await page.evaluate(()=>({day:window.api.date.value.getDate(),form:new FormData(document.querySelector('#form')).get('date'),events:window.api.events}))).toEqual({day:14,form:'2026-07-14',events:[]});
 expect(await input.evaluate(el=>el.validity.customError)).toBe(true);
 await input.fill('2026-07-20');await input.press('Enter');await expect(input).toHaveValue('2026-07-20');expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('date'))).toBe('2026-07-20');
 await page.evaluate(()=>window.api.date.update({options:{view:'calendar',enableTime:true,locale:'en',inline:true,now:window.api.now}}));await expect(input).toHaveCount(0);await expect(page.locator('.palm-ui-date-picker__calendar-time-wheels')).toBeVisible();
 expect(await page.evaluate(()=>window.api.events)).toEqual([['2026-07-20','input']]);
});
test('range presets draft does not change the form until apply, and Escape discards the next draft',async({page})=>{
 const input=page.getByRole('combobox',{name:'Range'});await input.press('ArrowDown');await expect(page.getByRole('dialog',{name:'Date picker'})).toBeVisible();
 const read=()=>page.evaluate(()=>{
  const {range,events}=window.api,v=range.value;
  return {start:v.start?.getDate()??null,end:v.end?.getDate()??null,form:new FormData(document.querySelector('#form')).get('range'),events,open:range.open};
 });
 await page.getByRole('button',{name:'Last 7 days',exact:true}).click();
 expect(await read()).toEqual({start:null,end:null,form:'',events:[],open:true});
 const apply=page.getByRole('button',{name:'Apply',exact:true});await expect(apply).toBeEnabled();
 await apply.click();await expect(input).toHaveValue(/2026-07-08.*2026-07-14/);
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('range'))).toBe('2026-07-08/2026-07-14');
 const committed={start:8,end:14,form:'2026-07-08/2026-07-14',events:[['2026-07-08','2026-07-14','select']],open:false};
 expect(await read()).toEqual(committed);
 await input.press('ArrowDown');await page.getByRole('button',{name:'Last 30 days',exact:true}).click();
 expect(await read()).toEqual({...committed,open:true});
 await page.keyboard.press('Escape');
 await expect(input).toHaveValue(/2026-07-08.*2026-07-14/);
 expect(await read()).toEqual(committed);
 // Reopening and applying without another edit must not resurrect the canceled draft.
 await input.press('ArrowDown');await expect(apply).toBeEnabled();await apply.click();
 expect(await read()).toEqual(committed);
 await page.evaluate(()=>{window.api.date.destroy();window.api.range.destroy();});await expect(page.locator('.palm-ui-date-picker')).toHaveCount(0);await expect(page.locator('#keep')).toHaveText('Keep');
});

test('form reset discards range confirmation draft and restores committed date model',async({page})=>{
 const date=page.getByRole('combobox',{name:'Date'}),range=page.getByRole('combobox',{name:'Range'});
 await date.fill('2026-07-20');await date.press('Enter');
 await range.press('ArrowDown');await page.getByRole('button',{name:'Last 7 days',exact:true}).click();
 await page.getByRole('button',{name:'Apply',exact:true}).click();
 await range.press('ArrowDown');await page.getByRole('button',{name:'Last 30 days',exact:true}).click();
 await page.evaluate(()=>document.querySelector('#form').reset());
 await expect(date).toHaveValue('2026-07-14');await expect(range).toHaveValue('');
 await expect(page.getByRole('dialog',{name:'Date picker'})).toHaveCount(0);
 expect(await page.evaluate(()=>Object.fromEntries(new FormData(document.querySelector('#form'))))).toEqual({date:'2026-07-14',range:''});
 expect(await page.evaluate(()=>window.api.events)).toEqual([['2026-07-20','input'],['2026-07-08','2026-07-14','select'],['2026-07-14','reset'],[null,null,'reset']]);
});

test('closed fields normalize external dates and reject unavailable calendar selections',async({page})=>{
 const result=await page.evaluate(()=>{
   const {date,range,now}=window.api;
   const min=new Date(2026,6,20);
   date.update({value:new Date(2026,6,1),options:{view:'wheel',minDate:min,now}});
   let rejected=false;
   try{range.update({value:{start:new Date(2026,6,10),end:new Date(2026,6,12)},options:{view:'calendar',mode:'range',minDate:min}});}catch(error){rejected=error instanceof RangeError;}
   const data=new FormData(document.querySelector('#form'));
   return {date:data.get('date'),range:data.get('range'),rejected,events:window.api.events};
 });
 expect(result).toEqual({date:'2026-07-20',range:'',rejected:true,events:[]});
});
test('typed wheel dates cannot silently clamp outside the configured bounds',async({page})=>{
 await page.evaluate(()=>window.api.date.update({options:{view:'wheel',minDate:new Date(2026,6,10)}}));
 const input=page.getByRole('combobox',{name:'Date'});
 await input.fill('2026-07-01');await input.press('Enter');
 await expect(input).toHaveAttribute('aria-invalid','true');
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('date'))).toBe('2026-07-14');
});

test('a failed formatter update keeps the committed date and native form unchanged',async({page})=>{
 const input=page.getByRole('combobox',{name:'Date'});
 const result=await page.evaluate(()=>{
   const {date,now}=window.api,original=date.element.querySelector('input[type=text]'),failure=new Error('format failure');
   let rejected=false,entered=0,proposed;
   try{date.update({value:new Date(2026,6,21),options:{view:'wheel',now,formatValue(value){entered++;proposed=value.getDate();throw failure;}}});}
   catch(error){rejected=error===failure;}
   return {rejected,entered,proposed,value:date.value.getDate(),form:new FormData(document.querySelector('#form')).get('date'),sameInput:date.element.querySelector('input[type=text]')===original,events:window.api.events};
 });
 expect(result).toEqual({rejected:true,entered:1,proposed:21,value:14,form:'2026-07-14',sameInput:true,events:[]});
 await expect(input).toHaveValue('2026-07-14');
 await input.fill('2026-07-23');await input.press('Enter');
 expect(await page.evaluate(()=>({value:window.api.date.value.getDate(),form:new FormData(document.querySelector('#form')).get('date'),events:window.api.events}))).toEqual({value:23,form:'2026-07-23',events:[['2026-07-23','input']]});
});
test('a failing open wheel update rolls back the field, model and form',async({page})=>{
 const input=page.getByRole('combobox',{name:'Date'});
 await input.press('ArrowDown');await expect(page.getByRole('dialog',{name:'Date picker'})).toBeVisible();
 const result=await page.evaluate(()=>{
   const {date,now}=window.api;let rejected=false;
   try{date.update({value:new Date(2026,6,21),options:{view:'wheel',now,formatMonth(){throw Error('month failure');}}});}
   catch(error){rejected=error.message==='month failure';}
   return {rejected,value:date.value.getDate(),form:new FormData(document.querySelector('#form')).get('date'),open:date.open};
 });
 expect(result).toEqual({rejected:true,value:14,form:'2026-07-14',open:true});
 await expect(input).toHaveValue('2026-07-14');
 await page.keyboard.press('Escape');
 await input.fill('2026-07-22');await input.press('Enter');
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('date'))).toBe('2026-07-22');
});

test.describe(() => {
 test.use({timezoneId:'America/New_York'});
 test('calendar time wheels and typed values preserve the later DST fold occurrence',async({page})=>{
  await page.evaluate(()=>window.api.date.update({value:new Date('2024-11-03T06:30:00Z'),options:{view:'calendar',enableTime:true,locale:'en',inline:true,now:()=>new Date('2024-11-03T06:30:00Z')}}));
  const minute=page.locator('.palm-ui-date-picker__calendar-time-wheels').getByRole('listbox',{name:'Minutes',exact:true});
  await minute.focus();await minute.press('ArrowDown');
  await expect.poll(()=>page.evaluate(()=>window.api.date.value.toISOString())).toBe('2024-11-03T06:31:00.000Z');
  await page.evaluate(()=>window.api.date.update({options:{view:'calendar',enableTime:true,locale:'en',inline:false}}));
  const input=page.getByRole('combobox',{name:'Date'});await input.fill('2024-11-03T01:45');await input.press('Enter');
  expect(await page.evaluate(()=>window.api.date.value.toISOString())).toBe('2024-11-03T06:45:00.000Z');
 });
});
test.describe(() => {
 test.use({timezoneId:'America/New_York'});
 test('calendar time columns do not offer a nonexistent DST hour',async({page})=>{
  await page.evaluate(()=>window.api.date.update({value:new Date('2024-03-10T06:30:00Z'),options:{view:'calendar',enableTime:true,locale:'en',inline:true}}));
  const hour=page.locator('.palm-ui-date-picker__calendar-time-wheels').getByRole('listbox',{name:'Hours',exact:true});
  await expect(hour).toBeVisible();
  const hours=(await hour.getByRole('option').allTextContents()).map(Number);
  expect([...hours].sort((a,b)=>a-b)).toEqual([0,1,...Array.from({length:21},(_,i)=>i+3)]);
 });
});

test('native editable dates share the text domain of the standalone engine',async({page})=>{
 const result=await page.evaluate(()=>{
   const {date,range}=window.api;
   const beyond=new Date(0);beyond.setFullYear(10001,0,1);
   date.update({value:beyond,options:{view:'wheel'}});
   let rejected=false;try{range.update({value:{start:beyond,end:beyond},options:{view:'calendar',mode:'range'}})}catch(error){rejected=error instanceof RangeError;}
   return {date:date.value.getFullYear(),form:new FormData(document.querySelector('#form')).get('date'),rejected};
 });
 expect(result).toEqual({date:9999,form:'9999-12-31',rejected:true});
});

test('native fields own a snapshot of mutable date bounds and static range presets',async({page})=>{
 const result=await page.evaluate(()=>{
   const {date,range}=window.api;
   const minimum=new Date(2026,6,1);
   const options={view:'wheel',minDate:minimum,locale:'en'};
   date.update({options,value:new Date(2026,6,14)});
   minimum.setDate(30);options.minDate=new Date(2026,7,1);
   date.update({label:'Snapshot date'});
   const afterMutation=date.value.getDate();
   let rejected=false;
   try{date.update({options:{...options,maxDate:new Date(2026,6,1)}})}catch(error){rejected=error instanceof RangeError;}
   date.update({label:'Date'});
   const afterRejected=date.value.getDate();
   const preset={label:'Snapshot range',value:{start:new Date(2026,6,8),end:new Date(2026,6,14)}};
   range.update({options:{view:'calendar',mode:'range',confirm:true,presets:[preset],locale:'en'}});
   preset.label='Mutated';preset.value.start.setDate(10);
   range.update({label:'Range'});
   return {afterMutation,afterRejected,rejected};
 });
 expect(result).toEqual({afterMutation:14,afterRejected:14,rejected:true});
 const range=page.getByRole('combobox',{name:'Range'});
 await range.focus();await range.press('ArrowDown');
 await page.getByRole('button',{name:'Snapshot range',exact:true}).click();
 await page.getByRole('button',{name:'Apply',exact:true}).click();
 expect(await page.evaluate(()=>new FormData(document.querySelector('#form')).get('range'))).toBe('2026-07-08/2026-07-14');
});
test('date fields accept real Dates from another window without losing the selection',async({page})=>{
 const result=await page.evaluate(()=>{
   const frame=document.createElement('iframe');document.body.append(frame);
   const foreign=new frame.contentWindow.Date(2026,6,23);
   window.api.date.update({value:foreign});
   const result={value:window.api.date.value?.getDate(),form:new FormData(document.querySelector('#form')).get('date')};
   frame.remove();return result;
 });
 expect(result).toEqual({value:23,form:'2026-07-23'});
});

test('form reset resolves external owners in the field shadow tree, including inline pickers',async({page})=>{
 const result=await page.evaluate(async()=>{
   const {mountTimePickerField}=await import('../../dist/index.js');
   const outside=document.createElement('form');outside.id='shadow-form-owner';document.body.append(outside);
   const host=document.createElement('div');document.body.append(host);
   const shadow=host.attachShadow({mode:'open'});
   const form=document.createElement('form');form.id=outside.id;
   const mount=document.createElement('div');shadow.append(form,mount);
   const events=[];
   const time=mountTimePickerField(mount,{name:'time',form:form.id,value:'09:30',options:{minuteStep:15},onChange:(value,reason)=>events.push(['time',value,reason])});
   const inline=mountTimePickerField(mount,{name:'inline',form:form.id,value:'11:00',options:{inline:true},onChange:(value,reason)=>events.push(['inline',value,reason])});
   try{
     time.update({value:'10:15'});inline.update({value:'12:00'});
     const values=()=>Object.fromEntries(new FormData(form));
     outside.reset();await new Promise(resolve=>setTimeout(resolve,30));
     const before=values();
     form.reset();await new Promise(resolve=>setTimeout(resolve,30));
     return {before,after:values(),events,outer:Object.fromEntries(new FormData(outside))};
   }finally{time.destroy();inline.destroy();host.remove();outside.remove();}
 });
 expect(result).toEqual({before:{time:'10:15',inline:'12:00'},after:{time:'09:30',inline:'11:00'},events:[['time','09:30','reset'],['inline','11:00','reset']],outer:{}});
});

test.describe(() => {
 test.use({timezoneId:'America/New_York'});
 test('native typed date-time uses the same bounded repeated-minute resolver as the engine',async({page})=>{
  await page.evaluate(()=>window.api.date.update({value:null,options:{view:'wheel',enableTime:true,minDate:new Date('2024-11-03T06:00:00Z'),maxDate:new Date('2024-11-03T06:59:00Z')}}));
  const input=page.getByRole('combobox',{name:'Date'});
  await input.fill('2024-11-03T01:45');await input.press('Enter');
  await expect(input).toHaveValue('2024-11-03T01:45');
  expect(await page.evaluate(()=>({instant:window.api.date.value?.toISOString(),form:new FormData(document.querySelector('#form')).get('date')}))).toEqual({instant:'2024-11-03T06:45:00.000Z',form:'2024-11-03T01:45'});
 });
});


test('wheel rejects a disabledDate update atomically without changing the form',async({page})=>{
 await page.goto('/tests/browser/date-field.html');
 await page.waitForFunction(()=>document.body.dataset.ready==='true');
 const result=await page.evaluate(()=>{
  const {date}=window.api;
  let rejected=false;
  try{date.update({options:{view:'wheel',disabledDate:()=>true}});}catch(error){rejected=error instanceof RangeError;}
  return {rejected,value:new FormData(document.querySelector('#form')).get('date')};
 });
 expect(result).toEqual({rejected:true,value:'2026-07-14'});
});


test.describe(() => {
 test.use({timezoneId:'UTC'});
 test('calendar-time disables a date with no whole minute inside the instant bounds',async({page})=>{
  await page.evaluate(()=>window.api.date.update({value:new Date('2026-07-15T00:00:00Z'),options:{view:'calendar',enableTime:true,locale:'en',inline:true,minDate:new Date('2026-07-14T23:59:30Z'),maxDate:new Date('2026-07-15T00:01:00Z')}}));
  const calendar=page.locator('.palm-ui-date-picker__calendar-time');
  const previous=calendar.getByRole('button',{name:/July 14, 2026/});
  await expect(previous).toBeDisabled();
  await expect(calendar.getByRole('button',{name:/July 15, 2026/})).toBeEnabled();
  expect(await page.evaluate(()=>window.api.date.value.toISOString())).toBe('2026-07-15T00:00:00.000Z');
 });
});

test.describe(() => {
 test.use({timezoneId:'America/St_Johns'});
 test('calendar-time exposes a neighboring civil day briefly available before a midnight rollback',async({page})=>{
  await page.evaluate(()=>window.api.date.update({value:new Date('2009-11-01T02:00:00Z'),options:{view:'calendar',enableTime:true,locale:'en',inline:true,minDate:new Date('2009-11-01T02:00:00Z'),maxDate:new Date('2009-11-01T03:00:00Z')}}));
  const calendar=page.locator('.palm-ui-date-picker__calendar-time');
  // en uses a Sunday-first week, so November 1 is not an October grid cell.
  const next=calendar.getByRole('button',{name:'Next month',exact:true});
  await expect(next).toBeEnabled();await next.click();
  await expect(calendar.getByRole('button',{name:/November 1, 2009/})).toBeEnabled();
  await calendar.getByRole('button',{name:/November 1, 2009/}).click();
  expect(await page.evaluate(()=>window.api.date.value.toISOString())).toBe('2009-11-01T02:30:00.000Z');
 });
});


test('editable popup distinguishes inside and outside interactions in nested closed shadows',async({page})=>{
 await page.goto('/tests/browser/date-field.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const result=await page.evaluate(async()=>{
  const {mountDatePickerField}=await import('../../dist/index.js');
  const outer=document.createElement('div');document.body.append(outer);
  const a=outer.attachShadow({mode:'closed'}),inner=document.createElement('div');a.append(inner);
  const b=inner.attachShadow({mode:'closed'}),mount=document.createElement('div'),sibling=document.createElement('button');b.append(mount,sibling);
  const field=mountDatePickerField(mount,{value:new Date(2026,6,14),options:{view:'calendar',locale:'en'}});
  const pointer=target=>target.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,composed:true,pointerId:7}));
  try{
   field.show();
   const opened=field.open;
   pointer(field.element.querySelector('input'));
   const internal=field.open;
   pointer(sibling);
   const siblingClosed=!field.open;
   field.show();pointer(document.body);
   return {opened,internal,siblingClosed,documentClosed:!field.open};
  }finally{field.destroy();outer.remove();}
 });
 expect(result).toEqual({opened:true,internal:true,siblingClosed:true,documentClosed:true});
});


test('native editable fields rebind submit and reset after moving between form trees',async({page})=>{
 await page.goto('/tests/browser/date-field.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 const result=await page.evaluate(async()=>{
  const {mountTimePickerField}=await import('../../dist/index.js');
  const detached=document.createElement('div'),events=[];
  const field=mountTimePickerField(detached,{name:'time',value:'09:30',onChange:(value,reason)=>events.push([value,reason])});
  const makeForm=()=>{
   const host=document.createElement('div');document.body.append(host);
   const form=document.createElement('form');host.attachShadow({mode:'closed'}).append(form);
   return {host,form};
  };
  const first=makeForm(),second=makeForm(),submissions=[];
  try{
   first.form.append(detached);
   first.form.addEventListener('submit',event=>{if(!event.defaultPrevented)submissions.push(new FormData(first.form).get('time'));event.preventDefault();});
   const input=field.element.querySelector('input[type=text]');
   input.value='10:15';input.dispatchEvent(new Event('input',{bubbles:true}));
   first.form.requestSubmit();
   const committed=field.value;
   second.form.append(detached);
   field.refreshFormOwner();
   first.form.reset();await new Promise(resolve=>setTimeout(resolve,30));
   const unaffected=field.value;
   second.form.reset();await new Promise(resolve=>setTimeout(resolve,30));
   return {submissions,committed,unaffected,reset:field.value,serialized:new FormData(second.form).get('time'),events};
  }finally{field.destroy();first.host.remove();second.host.remove();}
 });
 expect(result).toEqual({submissions:['10:15'],committed:'10:15',unaffected:'10:15',reset:'09:30',serialized:'09:30',events:[['10:15','input'],['09:30','reset']]});
});


test('deferred native reset preserves newer external values and text edits',async({page})=>{
 const result=await page.evaluate(async()=>{
  const {mountTimePickerField}=await import('../../dist/index.js');
  const form=document.createElement('form');document.body.append(form);
  const changes=[];
  const field=mountTimePickerField(form,{name:'time',value:'09:30',onChange:(value,reason)=>changes.push([value,reason])});
  const input=field.element.querySelector('input[type=text]');
  const tick=()=>new Promise(resolve=>setTimeout(resolve,30));
  const read=()=>[field.value,input.value,new FormData(form).get('time')];
  const edit=text=>{input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));};
  try{
   field.update({value:'10:00'});
   form.reset();field.update({value:'11:00'});
   await tick();const afterUpdate=read();
   form.addEventListener('reset',()=>field.update({value:'12:00'}),{once:true});
   form.reset();await tick();const duringReset=read();
   form.reset();edit('13:15');await tick();const afterEdit=read();
   input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
   const committed=read();
   form.reset();form.addEventListener('reset',event=>event.preventDefault(),{once:true});form.reset();
   await tick();const resetThenCanceled=read();
   return {afterUpdate,duringReset,afterEdit,committed,resetThenCanceled,changes};
  }finally{field.destroy();form.remove();}
 });
 expect(result).toEqual({
  afterUpdate:['11:00','11:00','11:00'],
  duringReset:['12:00','12:00','12:00'],
  afterEdit:['12:00','13:15','12:00'],
  committed:['13:15','13:15','13:15'],
  resetThenCanceled:['09:30','09:30','09:30'],
  changes:[['13:15','input'],['09:30','reset']],
 });
});


test('editable keyboard actions respect IME composition and canceled events',async({page})=>{
 const result=await page.evaluate(()=>{
  const {date,events}=window.api;
  const input=date.element.querySelector('input[type=text]');
  const host=date.element.parentElement;
  const read=()=>[date.value.getDate(),input.value,new FormData(document.querySelector('#form')).get('date'),date.open];
  const press=(key,isComposing=false)=>input.dispatchEvent(new KeyboardEvent('keydown',{key,isComposing,bubbles:true,cancelable:true}));
  const cancel=()=>host.addEventListener('keydown',event=>event.preventDefault(),{once:true,capture:true});
  input.value='2026-07-20';input.dispatchEvent(new Event('input',{bubbles:true}));
  cancel();press('Enter');const afterCanceledEnter=read();
  press('Escape',true);const afterComposition=read();
  cancel();press('Escape');const afterCanceledEscape=read();
  press('Enter');const committed=read();
  return {afterCanceledEnter,afterComposition,afterCanceledEscape,committed,events};
 });
 const draft=[14,'2026-07-20','2026-07-14',false];
 expect(result).toEqual({afterCanceledEnter:draft,afterComposition:draft,afterCanceledEscape:draft,
  committed:[20,'2026-07-20','2026-07-20',false],events:[['2026-07-20','input']]});
});


test('immediate requestSubmit reconciles completed resets for text and inline fields',async({page})=>{
 const result=await page.evaluate(async()=>{
  const {mountTimePickerField}=await import('../../dist/index.js');
  const host=document.createElement('div');document.body.append(host);
  const form=document.createElement('form');host.attachShadow({mode:'closed'}).append(form);
  const changes=[];
  const field=mountTimePickerField(form,{name:'time',value:'09:30',onChange:(value,reason)=>changes.push([value,reason])});
  const inline=mountTimePickerField(form,{name:'inline',value:'11:00',options:{inline:true}});
  const input=field.element.querySelector('input[type=text]');
  const submissions=[];
  form.addEventListener('submit',event=>{
   if(!event.defaultPrevented)submissions.push([field.value,inline.value,...new FormData(form).values()]);
   event.preventDefault();
  });
  const edit=text=>{input.value=text;input.dispatchEvent(new Event('input',{bubbles:true}));};
  const invalid=()=>{edit('bad');input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));};
  try{
   field.update({value:'10:00'});inline.update({value:'15:00'});
   edit('10:45');form.reset();form.requestSubmit();
   field.update({value:'11:00'});inline.update({value:'16:00'});
   invalid();form.reset();form.requestSubmit();
   field.update({value:'12:00'});invalid();
   form.addEventListener('reset',event=>event.preventDefault(),{once:true});
   form.reset();form.requestSubmit();
   const canceled=[field.value,input.value,input.validity.valid];
   form.reset();field.update({value:'13:00'});form.requestSubmit();
   await new Promise(resolve=>setTimeout(resolve,30));
   return {submissions,canceled,final:[field.value,input.value],changes};
  }finally{field.destroy();inline.destroy();host.remove();}
 });
 expect(result).toEqual({
  submissions:[['09:30','11:00','09:30','11:00'],['09:30','11:00','09:30','11:00'],['13:00','11:00','13:00','11:00']],
  canceled:['12:00','bad',false],final:['13:00','13:00'],changes:[['09:30','reset'],['09:30','reset']],
 });
});


test('flushFormReset synchronizes direct FormData without touching unrelated fields',async({page})=>{
 const result=await page.evaluate(async()=>{
  const {mountTimePickerField,mountCalendarDatePickerField}=await import('../../dist/index.js');
  const form=document.createElement('form');document.body.append(form);
  const other=document.createElement('input');other.name='time';other.value='unrelated';other.defaultValue='unrelated';form.append(other);
  const changes=[];
  const time=mountTimePickerField(form,{name:'time',value:'09:30',onChange:(value,reason)=>changes.push([value,reason])});
  const calendar=mountCalendarDatePickerField(form,{name:'date',value:new Date(2026,6,14),options:{inline:true,locale:'en'}});
  const read=()=>({value:time.value,day:calendar.value.getDate(),time:new FormData(form).getAll('time'),date:new FormData(form).get('date')});
  const flush=()=>{time.flushFormReset();calendar.flushFormReset();};
  let inside;
  try{
   time.update({value:'11:00'});calendar.update({value:new Date(2026,6,20)});
   form.addEventListener('reset',()=>{flush();inside=time.value;time.update({value:'12:00'});},{once:true});
   form.reset();flush();const superseded=read();
   form.addEventListener('reset',event=>event.preventDefault(),{once:true});
   form.reset();flush();const canceled=read();
   form.reset();flush();flush();const reset=read();
   await new Promise(resolve=>setTimeout(resolve,30));
   return {inside,superseded,canceled,reset,changes,final:read()};
  }finally{time.destroy();calendar.destroy();form.remove();}
 });
 expect(result).toEqual({inside:'11:00',
  superseded:{value:'12:00',day:14,time:['unrelated','12:00'],date:'2026-07-14'},
  canceled:{value:'12:00',day:14,time:['unrelated','12:00'],date:'2026-07-14'},
  reset:{value:'09:30',day:14,time:['unrelated','09:30'],date:'2026-07-14'},
  changes:[['09:30','reset']],final:{value:'09:30',day:14,time:['unrelated','09:30'],date:'2026-07-14'}});
});


test('invalid closed field options fail atomically before opening the panel',async({page})=>{
 const result=await page.evaluate(()=>{
  const {date}=window.api;
  const rejected=[];
  for(const patch of [
   {options:{view:'unknown'}},
   {format:'iso',options:{locale:'en_US'}},
   {options:{formatValue:true}},
   {onChange:true},
  ]){
   try{date.update(patch);rejected.push(false);}catch{rejected.push(true);}
  }
  return {rejected,value:date.value.getDate(),form:new FormData(document.querySelector('#form')).get('date'),open:date.open};
 });
 expect(result).toEqual({rejected:[true,true,true,true],value:14,form:'2026-07-14',open:false});
});

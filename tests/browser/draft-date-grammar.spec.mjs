import {test,expect} from './coverage-fixture.mjs';

test.use({timezoneId:'UTC'});

const apr5=Date.UTC(2026,3,5),apr6=Date.UTC(2026,3,6);
const cases=[];
for(const view of ['wheel','calendar']){
 cases.push({name:`${view} locale change`,view,action:'locale',discard:true},
  {name:`${view} explicit format change`,view,format:'mdy',action:'format',discard:true},
  {name:`${view} unrelated label update`,view,action:'label'},
  {name:`${view} fresh edit after grammar change`,view,action:'locale',discard:true,reedit:true},
  {name:`${view} stable ISO grammar`,view,format:'iso',action:'locale'},
  {name:`${view} existing committed date`,view,action:'locale',initial:true,discard:true});
}
for(const mode of ['range','multiple'])cases.push({name:`${mode} locale change`,view:'calendar',mode,action:'locale',discard:true},{name:`${mode} same grammar`,view:'calendar',mode,action:'label'});
cases.push({name:'same effective grammar despite locale and format option change',view:'calendar',action:'equivalent'},
 {name:'explicit grammar change with unchanged custom placeholder',view:'wheel',format:'mdy',action:'format',customPlaceholder:true,discard:true},
 {name:'rejected configuration preserves original draft',view:'calendar',action:'reject'},
 {name:'calendar facade uses the same grammar boundary',view:'calendar',facade:true,action:'locale',discard:true});

async function setup(page,c){
 await page.goto('/tests/browser/date-field.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
 return page.evaluate(async c=>{
  const {mountDatePickerField,mountCalendarDatePickerField}=await import('../../dist/index.js');
  const form=document.createElement('form'),host=document.createElement('div');form.append(host);document.body.append(form);
  const events=[],submits=[];
  const serialize=v=>v instanceof Date?v.getTime():Array.isArray(v)?v.map(d=>d.getTime()):v&&'start'in v?[v.start?.getTime()??null,v.end?.getTime()??null]:null;
  const mode=c.mode??'single',initial=c.initial?new Date(2026,3,5):mode==='range'?{start:null,end:null}:mode==='multiple'?[]:null;
  const options={view:c.view,mode,locale:'en-US',now:()=>new Date(2026,3,14),minDate:new Date(2026,3,1),maxDate:new Date(2026,5,30),...(c.customPlaceholder?{placeholder:'Date'}:{})};
  const binding=(c.facade?mountCalendarDatePickerField:mountDatePickerField)(host,{label:'Draft grammar',name:'selected',format:c.format??'locale',value:initial,options,onChange:(v,reason)=>events.push([serialize(v),reason])});
  const input=binding.element.querySelector('[role="combobox"]');binding.element.dataset.draftGrammar='true';
  form.addEventListener('submit',event=>{submits.push({trusted:event.isTrusted,cancelable:event.cancelable,canceled:event.defaultPrevented,form:new FormData(form).getAll('selected'),model:serialize(binding.value),events:events.slice()});event.preventDefault();});
  const read=()=>({text:input.value,placeholder:input.placeholder,focused:document.activeElement===input,invalid:input.validity.customError,model:serialize(binding.value),form:new FormData(form).getAll('selected'),events:events.slice(),submits:submits.slice()});
  window.grammarAudit={read,submit:()=>form.requestSubmit(),change(action){
   if(action==='locale')binding.update({options:{...options,locale:'ru-RU'}});
   else if(action==='format')binding.update({format:'dmy'});
   else if(action==='equivalent')binding.update({format:'mdy',options:{...options,locale:'ru-RU'}});
   else if(action==='reject'){try{binding.update({format:'unsupported'});}catch(error){return error instanceof RangeError;}return false;}
   else binding.update({label:'New label'});
  },reentrantChange(){
   binding.show();let calls=0;
   binding.update({options:{...options,locale:'ru-RU',disabledDate:()=>{if(++calls===1)form.requestSubmit();return false;}}});
   return calls;
  }};
  return read();
 },c);
}

for(const c of cases){
 test(`pending date grammar: ${c.name}`,async({page})=>{
  const initial=await setup(page,c),input=page.locator('[data-draft-grammar] [role="combobox"]');
  const read=()=>page.evaluate(()=>window.grammarAudit.read());
  const typed=c.mode==='range'?'04/05/2026 – 04/06/2026':c.mode==='multiple'?'04/05/2026, 04/06/2026':c.format==='iso'?'2026-04-06':'04/06/2026';
  await input.fill(typed);
  expect(await read()).toMatchObject({text:typed,focused:true,model:initial.model,form:initial.form,events:[],submits:[],invalid:false});
  const rejected=await page.evaluate(action=>window.grammarAudit.change(action),c.action);if(c.action==='reject')expect(rejected).toBe(true);
  const updated=await read();
  expect(updated).toMatchObject({focused:true,model:initial.model,form:initial.form,events:[],submits:[],invalid:false});
  if(c.customPlaceholder)expect(updated.placeholder).toBe('Date');
  else if(c.discard)expect(updated.placeholder).toContain('DD.MM.YYYY');
  if(c.reedit)await input.fill('06.04.2026');
  await page.evaluate(()=>window.grammarAudit.submit());
  const after=await read();
  const keptDraft=!c.discard||c.reedit;
  const expectedModel=keptDraft?(c.mode?[apr5,apr6]:apr6):initial.model;
  const expectedForm=keptDraft?(c.mode==='range'?['2026-04-05/2026-04-06']:c.mode==='multiple'?['2026-04-05','2026-04-06']:['2026-04-06']):initial.form;
  const expectedEvents=keptDraft?[[expectedModel,'input']]:[];
  // Assert what the ordinary native submit listener saw, not just displayed text.
  expect(after).toMatchObject({model:expectedModel,form:expectedForm,events:expectedEvents,invalid:false,
   submits:[{trusted:true,cancelable:true,canceled:false,form:expectedForm,model:expectedModel,events:expectedEvents}]});
  if(!c.reedit)expect(updated.text).toBe(c.discard?(c.initial?'05.04.2026':''):typed);
 });
}

for(const action of ['locale','label'])test(`invalid draft validity follows ${action==='locale'?'changed':'unchanged'} date grammar`,async({page})=>{
 const initial=await setup(page,{view:'wheel'}),input=page.locator('[data-draft-grammar] [role="combobox"]');
 await input.fill('not-a-date');await input.press('Enter');await expect(input).toHaveAttribute('aria-invalid','true');
 await page.evaluate(action=>window.grammarAudit.change(action),action);
 const after=await page.evaluate(()=>{window.grammarAudit.submit();return window.grammarAudit.read();});
 expect(after).toMatchObject({text:action==='locale'?'':'not-a-date',invalid:action==='label',model:initial.model,form:initial.form,events:[],submits:action==='locale'?[{trusted:true,cancelable:true,canceled:false,form:initial.form,model:initial.model,events:[]}]:[]});
});

test('a calendar callback submits during grammar staging without reinterpreting the draft',async({page})=>{
 const initial=await setup(page,{view:'calendar'}),input=page.locator('[data-draft-grammar] [role="combobox"]');
 await input.fill('04/06/2026');
 const calls=await page.evaluate(()=>window.grammarAudit.reentrantChange());expect(calls).toBeGreaterThan(0);
 const after=await page.evaluate(()=>window.grammarAudit.read());
 expect(after).toMatchObject({text:'',invalid:false,model:initial.model,form:initial.form,events:[],submits:[{trusted:true,cancelable:true,canceled:true,form:initial.form,model:initial.model,events:[]}]});
 await input.fill('06.04.2026');await page.evaluate(()=>window.grammarAudit.submit());
 expect(await page.evaluate(()=>window.grammarAudit.read())).toMatchObject({model:apr6,form:['2026-04-06'],events:[[apr6,'input']]});
});

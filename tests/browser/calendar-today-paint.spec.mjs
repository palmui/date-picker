import {test,expect} from './coverage-fixture.mjs';
import {capture,difference} from './calendar-focus-paint.mjs';

test.use({viewport:{width:760,height:700},deviceScaleFactor:1});

const day=(page,n)=>page.locator('.sdp-calendar__day:not(.is-outside)').filter({hasText:new RegExp('^'+n+'$')});

for(const palette of ['forced-light','forced-dark','ordinary'])for(const mode of ['single','range']){
 const forced=palette!=='ordinary';
 test(`calendar ${mode} current-day paint in ${palette}`,async({page,browserName},info)=>{
  test.skip(browserName!=='chromium','Pixel and forced-colors acceptance uses Chromium, as in the original audit.');
  await page.emulateMedia({forcedColors:forced?'active':'none',colorScheme:palette==='forced-dark'?'dark':'light',reducedMotion:'reduce'});
  await page.goto('/tests/browser/calendar-field.html');
  await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.evaluate(async mode=>{
   window.api.calendar.destroy();
   const {mountDatePickerField}=await import('../../dist/index.js');
   const before=document.createElement('button'),after=document.createElement('button'),host=document.createElement('div');
   before.textContent='Before calendar';after.textContent='After calendar';host.style.width='360px';document.body.append(before,host,after);
   const date=n=>new Date(2026,6,n),events=[],options={view:'calendar',mode,locale:'en-US',inline:true,now:()=>date(20)};
   const binding=mountDatePickerField(host,{label:'Inline calendar',format:'iso',value:mode==='range'?{start:date(12),end:date(18)}:date(14),options,onChange:(value,reason)=>events.push(reason)});
   window.todayPaint={
    now:n=>binding.update({options:{...options,now:()=>date(n)}}),
    read:()=>{const v=binding.value;return {value:v instanceof Date?v.getDate():[v.start.getDate(),v.end.getDate()],events:events.slice()};}
   };
  },mode);
  await page.evaluate(()=>document.fonts.ready);
  const read=()=>page.evaluate(()=>window.todayPaint.read());
  const expected={value:mode==='range'?[12,18]:14,events:[]};
  const selected=mode==='range'?18:14;
  expect(await read()).toEqual(expected);
  expect(await page.evaluate(()=>matchMedia('(forced-colors: active)').matches)).toBe(forced);
  await page.getByRole('button',{name:'Before calendar',exact:true}).click();
  await page.mouse.move(1,1);
  await expect(day(page,20)).toHaveAttribute('aria-current','date');
  await expect(day(page,21)).not.toHaveAttribute('aria-current','date');
  await expect(day(page,selected)).toHaveClass(/is-selected|is-range-end/);
  const before20=await capture(page,day(page,20)),before21=await capture(page,day(page,21)),beforeSelected=await capture(page,day(page,selected));
  await page.evaluate(()=>window.todayPaint.now(21));
  await expect(day(page,20)).not.toHaveAttribute('aria-current','date');
  await expect(day(page,20)).not.toHaveClass(/is-today/);
  await expect(day(page,21)).toHaveAttribute('aria-current','date');
  await expect(day(page,21)).toHaveClass(/is-today/);
  await expect(day(page,selected)).toHaveClass(/is-selected|is-range-end/);
  await expect(page.getByRole('button',{name:'Before calendar',exact:true})).toBeFocused();
  expect(await read()).toEqual(expected);
  const after20=await capture(page,day(page,20)),after21=await capture(page,day(page,21));
  const move=[await difference(page,before20,after20),await difference(page,before21,after21)];
  // Reach today via the real roving-tabindex keyboard path.
  for(let i=0;i<12;i++){
   await page.keyboard.press('Tab');
   if(await page.evaluate(()=>Boolean(document.activeElement?.dataset.dayOrdinal)))break;
  }
  const ordinal=Number(await day(page,21).getAttribute('data-day-ordinal'));
  for(let i=0;i<40;i++){
   const current=await page.evaluate(()=>Number(document.activeElement?.dataset.dayOrdinal));
   expect(current).toBeGreaterThan(0);
   if(current===ordinal)break;
   await page.keyboard.press(current<ordinal?'ArrowRight':'ArrowLeft');
  }
  await expect(day(page,21)).toBeFocused();
  expect(await day(page,21).evaluate(el=>el.matches(':focus-visible'))).toBe(true);
  const focus=await difference(page,after21,await capture(page,day(page,21)));
  expect(await read()).toEqual(expected);
  for(let i=0;i<12;i++){
   await page.keyboard.press('Tab');
   if(await page.getByRole('button',{name:'After calendar',exact:true}).evaluate(el=>el===document.activeElement))break;
  }
  await expect(page.getByRole('button',{name:'After calendar',exact:true})).toBeFocused();
  // Collision: today and selected date must have independent ink in forced colors.
  await page.evaluate(n=>window.todayPaint.now(n),selected);
  await expect(day(page,selected)).toHaveAttribute('aria-current','date');
  await expect(day(page,selected)).toHaveClass(/is-selected|is-range-end/);
  await expect(day(page,21)).not.toHaveAttribute('aria-current','date');
  const collision=await difference(page,beforeSelected,await capture(page,day(page,selected)));
  expect(await read()).toEqual(expected);
  await info.attach('today-paint-observations',{body:JSON.stringify({move,focus,collision},null,2),contentType:'application/json'});
  for(const [index,diff] of move.entries())expect(diff.circle,`Current-day marker must visibly move at July ${20+index}`).toBeGreaterThan(6);
  expect(focus.outside,'Independent external keyboard focus ring').toBeGreaterThan(20);
  if(forced)expect(collision.circle,'Selected date also visibly marks today').toBeGreaterThan(6);
 });
}

import {test,expect} from './coverage-fixture.mjs';
import {verifyCalendarFocusPaint} from './calendar-focus-paint.mjs';

test.use({viewport:{width:760,height:700},deviceScaleFactor:1});

for(const forced of [true,false])for(const mode of ['single','range']){
 test(`calendar ${mode} focus pixels in ${forced?'forced':'ordinary'} colors`,async({page,browserName},info)=>{
  test.skip(browserName!=='chromium','Pixel and forced-colors acceptance uses Chromium, as in the original audit.');
  await page.emulateMedia({forcedColors:forced?'active':'none',reducedMotion:'reduce'});
  await page.goto('/tests/browser/calendar-field.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.evaluate(async mode=>{
   window.api.calendar.destroy();const {mountDatePickerField}=await import('../../dist/index.js');
   const before=document.createElement('button'),after=document.createElement('button'),host=document.createElement('div');before.textContent='Before calendar';after.textContent='After calendar';
   host.style.width='360px';document.body.append(before,host,after);
   const events=[],date=n=>new Date(2026,6,n),value=mode==='range'?{start:date(12),end:date(18)}:date(14);
   const binding=mountDatePickerField(host,{label:'Inline calendar',format:'iso',value,options:{view:'calendar',mode,locale:'en-US',inline:true,now:()=>date(20)},onChange:(value,reason)=>events.push(reason)});
   const read=()=>{const v=binding.value,day=d=>d?.getDate()??null;return {value:v instanceof Date?day(v):[day(v.start),day(v.end)],events:events.slice()};};
   window.calendarPaint={read,update:()=>binding.update({value:mode==='range'?{start:date(5),end:date(8)}:date(5)})};
  },mode);
  await verifyCalendarFocusPaint(page,mode,forced,info);
 });
}

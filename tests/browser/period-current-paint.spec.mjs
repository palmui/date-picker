import {test,expect} from './coverage-fixture.mjs';
import {capture,difference} from './calendar-focus-paint.mjs';
import {periodCell,readPeriod,setupPeriod,focusPeriod,leavePeriod} from './period-paint.mjs';

test.use({viewport:{width:760,height:700},deviceScaleFactor:1,timezoneId:'UTC'});

for(const palette of ['forced-light','forced-dark','ordinary'])for(const precision of ['month','year'])for(const theme of ['midnight','graphite']){
 test(`period ${precision} current marker in ${palette} / ${theme}`,async({page,browserName},info)=>{
  test.skip(browserName!=='chromium','Pixel and forced-colors acceptance uses Chromium, as in the original audit.');
  const value=precision==='month'?'2026-03':'2025',old=precision==='month'?'2026-07':'2026',next=precision==='month'?'2026-08':'2027';
  const first=[2026,6,14],second=precision==='month'?[2026,7,14]:[2027,6,14];
  const options={precision,palette,theme,value};
  const expectState=async(current,other,selection)=>{
   await expect(periodCell(page,current)).toHaveAttribute('aria-current','date');
   await expect(periodCell(page,other)).not.toHaveAttribute('aria-current','date');
   await expect(periodCell(page,selection)).toHaveAttribute('aria-pressed','true');
   await expect(page.getByRole('button',{name:'Before periods',exact:true})).toBeFocused();
   expect(await readPeriod(page)).toEqual({value:selection,form:selection,events:[]});
  };
  await setupPeriod(page,{...options,now:first});
  await expectState(old,next,value);
  await expect(periodCell(page,old)).toHaveAttribute('aria-pressed','false');
  await expect(periodCell(page,next)).toHaveAttribute('aria-pressed','false');
  const previousCurrent=await capture(page,periodCell(page,old)),previousOther=await capture(page,periodCell(page,next));
  await setupPeriod(page,{...options,now:second});
  await expectState(next,old,value);
  const oldDiff=await difference(page,previousCurrent,await capture(page,periodCell(page,old)));
  const newDiff=await difference(page,previousOther,await capture(page,periodCell(page,next)));
  // Compare identical selected cells with/without current state; selection itself must not change.
  await setupPeriod(page,{...options,now:second,value:old});
  await expectState(next,old,old);
  const selectedNonCurrent=await capture(page,periodCell(page,old));
  await setupPeriod(page,{...options,now:first,value:old});
  await expectState(old,next,old);
  const selectedCurrent=await capture(page,periodCell(page,old));
  const collision=await difference(page,selectedNonCurrent,selectedCurrent);
  await focusPeriod(page,old);
  const focus=await difference(page,selectedCurrent,await capture(page,periodCell(page,old)));
  await leavePeriod(page);
  const unfocused=await difference(page,selectedCurrent,await capture(page,periodCell(page,old)));
  expect(await readPeriod(page)).toEqual({value:old,form:old,events:[]});
  await info.attach('period-current-paint',{body:JSON.stringify({oldDiff,newDiff,collision,focus,unfocused},null,2),contentType:'application/json'});
  expect(oldDiff.inside,'Current marker removed from old month/year').toBeGreaterThan(4);
  expect(newDiff.inside,'Current marker added to new month/year').toBeGreaterThan(4);
  if(palette!=='ordinary'||theme!=='graphite')expect(collision.inside,'Current marker remains visible on selected month/year').toBeGreaterThan(4);
  expect(focus.total,'Keyboard focus independently changes paint').toBeGreaterThan(20);
  expect(unfocused.total,'Leaving focus restores the same selected/current paint').toBeLessThan(12);
 });
}

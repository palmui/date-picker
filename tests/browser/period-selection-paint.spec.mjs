import {test,expect} from './coverage-fixture.mjs';
import {capture,difference} from './calendar-focus-paint.mjs';
import {periodCell,readPeriod,setupPeriod,focusPeriod,leavePeriod} from './period-paint.mjs';

test.use({viewport:{width:760,height:700},deviceScaleFactor:1,timezoneId:'UTC'});

for(const palette of ['forced-light','forced-dark','ordinary'])for(const precision of ['month','year'])for(const theme of ['midnight','graphite']){
 test(`period ${precision} committed selection paint in ${palette} / ${theme}`,async({page,browserName},info)=>{
  test.skip(browserName!=='chromium','Pixel and forced-colors acceptance uses Chromium, as in the original audit.');
  const value=precision==='month'?'2026-03':'2025',next=precision==='month'?'2026-04':'2026';
  await setupPeriod(page,{precision,palette,value,theme});
  const old=periodCell(page,value),fresh=periodCell(page,next),initial={value,form:value,events:[]};
  await expect(old).toHaveAttribute('aria-pressed','true');await expect(fresh).toHaveAttribute('aria-pressed','false');
  expect(await readPeriod(page)).toEqual(initial);
  const oldSelected=await capture(page,old),nextUnselected=await capture(page,fresh);
  await focusPeriod(page,value);
  const focusOld=await difference(page,oldSelected,await capture(page,old));
  await page.keyboard.press('ArrowRight');await expect(fresh).toBeFocused();
  await expect(old).toHaveAttribute('aria-pressed','true');await expect(fresh).toHaveAttribute('aria-pressed','false');
  expect(await readPeriod(page)).toEqual(initial);
  const focusNext=await difference(page,nextUnselected,await capture(page,fresh));
  await page.keyboard.press('Enter');
  await expect(fresh).toBeFocused();await expect(fresh).toHaveAttribute('aria-pressed','true');await expect(old).toHaveAttribute('aria-pressed','false');
  expect(await readPeriod(page)).toEqual({value:next,form:next,events:[[next,'select']]});
  const nextFocused=await capture(page,fresh);
  await leavePeriod(page);
  const oldUnselected=await capture(page,old),nextSelected=await capture(page,fresh);
  const selectionOld=await difference(page,oldSelected,oldUnselected),selectionNext=await difference(page,nextUnselected,nextSelected);
  const focusCommitted=await difference(page,nextFocused,nextSelected);
  await fresh.hover();
  const hoverSelected=await difference(page,nextSelected,await capture(page,fresh));
  expect(await readPeriod(page)).toEqual({value:next,form:next,events:[[next,'select']]});
  await info.attach('period-selection-paint',{body:JSON.stringify({selectionOld,selectionNext,focusOld,focusNext,focusCommitted,hoverSelected},null,2),contentType:'application/json'});
  // Compare identical cells after focus leaves, not different labels.
  expect(selectionOld.inside,'Old period loses visible committed selection').toBeGreaterThan(50);
  expect(selectionNext.inside,'New period retains visible committed selection').toBeGreaterThan(50);
  if(palette!=='ordinary')expect(hoverSelected.inside,'Hover must not replace the forced-color selection fill').toBeLessThan(12);
  for(const diff of [focusOld,focusNext,focusCommitted])expect(diff.total,'Focus independently changes paint').toBeGreaterThan(20);
 });
}

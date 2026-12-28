import {expect} from './coverage-fixture.mjs';

const day=(page,n)=>page.locator('.sdp-calendar__day:not(.is-outside)').filter({hasText:new RegExp('^'+n+'$')});

export async function capture(page,locator){
 const box=await locator.boundingBox();expect(box).not.toBeNull();
 const x=Math.floor(box.x)-4,y=Math.floor(box.y)-4;
 const clip={x,y,width:Math.ceil(box.x+box.width)+4-x,height:Math.ceil(box.y+box.height)+4-y};
 const png=await page.screenshot({clip,animations:'disabled',scale:'css'});
 return {png:png.toString('base64'),clip,box};
}

export async function difference(page,before,after){
 expect(after.clip).toEqual(before.clip);expect(after.box).toEqual(before.box);
 return page.evaluate(async({before,after})=>{
  async function decode(data){
   const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/png'}));
   const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
   const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();return ctx.getImageData(0,0,canvas.width,canvas.height);
  }
  const [a,b]=await Promise.all([decode(before.png),decode(after.png)]);
  if(a.width!==b.width||a.height!==b.height)throw new Error('Crop dimensions changed');
  const {box,clip}=before;let total=0,outside=0,inside=0,circle=0,rim=0;
  for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++){
   const i=(y*a.width+x)*4;
   if(a.data[i]===b.data[i]&&a.data[i+1]===b.data[i+1]&&a.data[i+2]===b.data[i+2]&&a.data[i+3]===b.data[i+3])continue;
   total++;const px=x+clip.x+0.5,py=y+clip.y+0.5;
   if(px<box.x||px>=box.x+box.width||py<box.y||py>=box.y+box.height)outside++;else inside++;
   const radius=Math.hypot((px-box.x-box.width/2)/(box.width/2),(py-box.y-box.height/2)/(box.height/2));
   if(radius<=1){circle++;if(radius>=0.78)rim++;}
  }
  return {total,outside,inside,circle,rim};
 },{before,after});
}

/** Probe real focus paint without depending on the CSS selector used to implement it. */
export async function verifyCalendarFocusPaint(page,mode,forced,info){
 const targets=mode==='range'?[12,14,18,20]:[14,18,20];
 const selected=mode==='range'?[12,14,18]:[14],endpoints=mode==='range'?[12,18]:[14];
 const read=()=>page.evaluate(()=>window.calendarPaint.read());
 const initial=await read();expect(initial).toEqual({value:mode==='range'?[12,18]:14,events:[]});
 expect(await page.evaluate(()=>matchMedia('(forced-colors: active)').matches)).toBe(forced);
 await page.evaluate(()=>document.fonts.ready);await page.getByRole('button',{name:'Before calendar',exact:true}).click();await page.mouse.move(1,1);
 const images=new Map();
 for(const n of targets){const locator=day(page,n);await expect(locator).toHaveCount(1);await expect(locator).not.toBeFocused();images.set(n,await capture(page,locator));}
 // Enter the real roving-tabindex grid using hardware-equivalent Tab.
 let current;
 for(let i=0;i<12;i++){
  await page.keyboard.press('Tab');current=await page.evaluate(()=>document.activeElement?.dataset.dayOrdinal??null);if(current!==null)break;
 }
 expect(current).not.toBeNull();const observations=[];
 for(const n of targets){
  const locator=day(page,n),ordinal=Number(await locator.getAttribute('data-day-ordinal'));
  for(let i=0;i<40&&Number(current)!==ordinal;i++){
   await page.keyboard.press(Number(current)<ordinal?'ArrowRight':'ArrowLeft');current=await page.evaluate(()=>document.activeElement?.dataset.dayOrdinal??null);
   if(current===null)throw new Error('Arrow navigation left the calendar');
  }
  await expect(locator).toBeFocused();expect(await locator.evaluate(el=>el.matches(':focus-visible'))).toBe(true);
  expect(await locator.evaluate(el=>el.parentElement.getAttribute('aria-selected'))).toBe(String(selected.includes(n)));
  expect(await locator.evaluate(el=>el.matches('.is-selected,.is-range-start,.is-range-end'))).toBe(endpoints.includes(n));
  if(n===20)await expect(locator).toHaveAttribute('aria-current','date');
  const focused=await capture(page,locator),diff=await difference(page,images.get(n),focused);
  const outline=await locator.evaluate(el=>{const s=getComputedStyle(el);return {width:s.outlineWidth,style:s.outlineStyle,offset:s.outlineOffset};});
  observations.push({day:n,selected:selected.includes(n),endpoint:endpoints.includes(n),diff,outline});
  await info.attach(`day-${n}-unfocused`,{body:Buffer.from(images.get(n).png,'base64'),contentType:'image/png'});
  await info.attach(`day-${n}-focused`,{body:Buffer.from(focused.png,'base64'),contentType:'image/png'});
  expect(await read()).toEqual(initial);
 }
 // Reach the external trailing control by Tab (calendar actions may come first).
 for(let i=0;i<12;i++){
  if(await page.getByRole('button',{name:'After calendar',exact:true}).evaluate(el=>el===document.activeElement))break;
  await page.keyboard.press('Tab');
 }
 await expect(page.getByRole('button',{name:'After calendar',exact:true})).toBeFocused();
 expect(await read()).toEqual(initial);
 await page.evaluate(()=>window.calendarPaint.update());
 await expect(day(page,5)).toHaveClass(/is-selected|is-range-start/);await expect(day(page,14)).not.toHaveClass(/is-selected|is-range-start|is-range-end|is-in-range/);
 if(mode==='range')await expect(day(page,8)).toHaveClass(/is-range-end/);
 expect(await read()).toEqual({value:mode==='range'?[5,8]:5,events:[]});
 // Compare the same unfocused, previously selected date after the public
 // model update. The chosen-day paint itself must remain distinguishable.
 const selection=[];
 for(const n of endpoints){const current=await capture(page,day(page,n)),diff=await difference(page,images.get(n),current);selection.push({day:n,diff});}
 // Report all target pairs even if the selected date has no focus paint.
 await info.attach('focus-paint-observations',{body:JSON.stringify({forced,mode,observations,selection},null,2),contentType:'application/json'});
 for(const o of observations){
  expect(o.diff.total,`Day ${o.day}: actual focused/unfocused pixels`).toBeGreaterThan(20);
  expect(o.diff.outside,`Day ${o.day}: separate external keyboard focus ring`).toBeGreaterThan(20);
  if(forced&&o.endpoint)expect(o.diff.circle,`Day ${o.day}: circular selection paint remains while focus changes`).toBeLessThan(12);
 }
 for(const o of selection)expect(o.diff.rim,`Day ${o.day}: selection paint differs from same unselected date`).toBeGreaterThan(20);
 return observations;
}

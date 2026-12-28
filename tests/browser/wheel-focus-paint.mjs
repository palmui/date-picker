import {expect} from './coverage-fixture.mjs';
import {capture,difference} from './calendar-focus-paint.mjs';

// Compare decoded pixels at identical positions, not the declared CSS color.
// Require high-contrast ink around all four straight edges, including against
// the adjoining surface on either side of the wheel's perimeter.
async function perimeterContrast(page,before,after){
 expect(after.clip).toEqual(before.clip);expect(after.box).toEqual(before.box);
 return page.evaluate(async({before,after})=>{
  async function decode(data){
   const bitmap=await createImageBitmap(new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/png'}));
   const canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;
   const ctx=canvas.getContext('2d');ctx.drawImage(bitmap,0,0);bitmap.close();return ctx.getImageData(0,0,canvas.width,canvas.height);
  }
  const [a,b]=await Promise.all([decode(before.png),decode(after.png)]);
  if(a.width!==b.width||a.height!==b.height)throw new Error('Crop dimensions changed');
  const {box,clip}=before;
  const left=box.x-clip.x,top=box.y-clip.y,right=left+box.width,bottom=top+box.height;
  const lum=(image,x,y)=>{
   const start=(Math.floor(y)*image.width+Math.floor(x))*4;
   const linear=v=>{v/=255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4;};
   return 0.2126*linear(image.data[start])+0.7152*linear(image.data[start+1])+0.0722*linear(image.data[start+2]);
  };
  const ratio=(x,y)=>(Math.max(x,y)+0.05)/(Math.min(x,y)+0.05);
  const edges={left:new Set(),right:new Set(),top:new Set(),bottom:new Set()};
  let changed=0,strong=0,max=1,centerChanged=0;
  for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++){
   const k=(y*a.width+x)*4;
   if(a.data[k]===b.data[k]&&a.data[k+1]===b.data[k+1]&&a.data[k+2]===b.data[k+2]&&a.data[k+3]===b.data[k+3])continue;
   changed++;
   const px=x+0.5,py=y+0.5,ink=lum(b,x,y),matched=ratio(ink,lum(a,x,y));
   max=Math.max(max,matched);
   if(px>left+8&&px<right-8&&Math.abs(py-(top+bottom)/2)<12)centerChanged++;
   let edge,inner,outer,position;
   if(py>top+8&&py<bottom-8){
    if(Math.abs(px-left)<=3){edge='left';inner=lum(a,left+3.5,y);outer=lum(a,left-3.5,y);position=y;}
    if(Math.abs(px-right)<=3){edge='right';inner=lum(a,right-3.5,y);outer=lum(a,right+3.5,y);position=y;}
   }
   if(px>left+8&&px<right-8){
    if(Math.abs(py-top)<=3){edge='top';inner=lum(a,x,top+3.5);outer=lum(a,x,top-3.5);position=x;}
    if(Math.abs(py-bottom)<=3){edge='bottom';inner=lum(a,x,bottom-3.5);outer=lum(a,x,bottom+3.5);position=x;}
   }
   if(edge&&Math.min(matched,ratio(ink,inner),ratio(ink,outer))>=3){
    strong++;edges[edge].add(position);
   }
  }
  return {changed,strong,max,centerChanged,edges:Object.fromEntries(Object.entries(edges).map(([k,v])=>[k,v.size]))};
 },{before,after});
}

const activeSelection=wheel=>wheel.evaluate(el=>{
 const id=el.getAttribute('aria-activedescendant'),option=id&&el.ownerDocument.getElementById(id);
 if(!option||!el.contains(option))return null;
 const a=option.getBoundingClientRect(),b=el.getBoundingClientRect();
 return {text:option.textContent?.trim(),selected:option.getAttribute('aria-selected'),classSelected:option.classList.contains('is-selected'),centerError:Math.abs((a.top+a.height/2)-(b.top+b.height/2))};
});

export async function verifyWheelFocusPaint(page,kind,info){
 const initial=kind==='date'?'2026-07-14':'09:30',next=kind==='date'?'2026-07-15':'10:30';
 const previousLabel=kind==='date'?'14':'09',nextLabel=kind==='date'?'15':'10';
 const wheel=page.getByRole('listbox',{name:kind==='date'?'Day':'Hours',exact:true});
 const read=()=>page.evaluate(()=>window.wheelPaint.read());
 await page.evaluate(()=>document.fonts.ready);
 await page.getByRole('button',{name:'Before wheel',exact:true}).click();
 await page.mouse.move(1,1);
 expect(await read()).toEqual({value:initial,form:initial,events:[]});
 const expectSelection=async text=>{
  await expect.poll(async()=>{const selection=await activeSelection(wheel);return selection&&{text:selection.text,selected:selection.selected,classSelected:selection.classSelected};}).toEqual({text,selected:'true',classSelected:true});
  await expect.poll(async()=> (await activeSelection(wheel))?.centerError??Infinity).toBeLessThan(2);
 };
 await expectSelection(previousLabel);
 const before=await capture(page,wheel);
 for(let i=0;i<12;i++){
  await page.keyboard.press('Tab');
  if(await wheel.evaluate(el=>el===document.activeElement))break;
 }
 await expect(wheel).toBeFocused();
 expect(await wheel.evaluate(el=>el.matches(':focus-visible'))).toBe(true);
 await expectSelection(previousLabel);
 expect(await read()).toEqual({value:initial,form:initial,events:[]});
 const focused=await capture(page,wheel),focus=await perimeterContrast(page,before,focused);
 await page.keyboard.press('ArrowDown');
 await expect(wheel).toBeFocused();
 await expectSelection(nextLabel);
 expect(await read()).toEqual({value:next,form:next,events:[[next,'select']]});
 const nextFocused=await capture(page,wheel);
 for(let i=0;i<12;i++){
  await page.keyboard.press('Tab');
  if(await page.getByRole('button',{name:'After wheel',exact:true}).evaluate(el=>el===document.activeElement))break;
 }
 await expect(page.getByRole('button',{name:'After wheel',exact:true})).toBeFocused();
 await expectSelection(nextLabel);
 expect(await read()).toEqual({value:next,form:next,events:[[next,'select']]});
 const nextUnfocused=await capture(page,wheel),exitFocus=await perimeterContrast(page,nextUnfocused,nextFocused);
 const selectionChange=await difference(page,before,nextUnfocused);
 await info.attach('wheel-focus-observations',{body:JSON.stringify({focus,exitFocus,selectionChange},null,2),contentType:'application/json'});
 for(const [name,image] of [['before',before],['focused',focused],['next-focused',nextFocused],['next-unfocused',nextUnfocused]])
  await info.attach(name,{body:Buffer.from(image.png,'base64'),contentType:'image/png'});
 for(const observation of [focus,exitFocus]){
  expect(observation.centerChanged,'Keyboard focus must not repaint the central selected number').toBeLessThan(8);
  expect(observation.strong,'Perimeter pixels with 3:1 contrast against matched unfocused and adjacent paint').toBeGreaterThan(100);
  expect(observation.edges.left).toBeGreaterThan(before.box.height*0.6);
  expect(observation.edges.right).toBeGreaterThan(before.box.height*0.6);
  expect(observation.edges.top).toBeGreaterThan(before.box.width*0.5);
  expect(observation.edges.bottom).toBeGreaterThan(before.box.width*0.5);
 }
 expect(selectionChange.inside,'Committed wheel selection changes visible pixels independently of focus').toBeGreaterThan(30);
}

import {test,expect} from './coverage-fixture.mjs';
import {verifyWheelFocusPaint} from './wheel-focus-paint.mjs';

test.use({viewport:{width:760,height:700},deviceScaleFactor:1,timezoneId:'UTC'});

const themes=['carbon','ember','graphite','midnight','paper','porcelain','slate','smoke'];
const palettes=[...themes.map(theme=>({theme,forced:false,colorScheme:'light'})),...['light','dark'].map(colorScheme=>({theme:'midnight',forced:true,colorScheme}))];

for(const {theme,forced,colorScheme} of palettes)for(const kind of ['date','time']){
 test(`wheel ${kind} focus contrast in ${theme} / ${forced?'forced-'+colorScheme:'ordinary'}`,async({page,browserName},info)=>{
  test.skip(browserName!=='chromium','Decoded forced- and ordinary-color acceptance uses Chromium, as in the original audit.');
  await page.emulateMedia({forcedColors:forced?'active':'none',colorScheme,reducedMotion:'reduce'});
  await page.goto('/tests/browser/date-field.html');await expect(page.locator('body')).toHaveAttribute('data-ready','true');
  await page.evaluate(async({theme,kind})=>{
   window.api.date.destroy();window.api.range.destroy();document.documentElement.dataset.palmTheme=theme;
   const {mountDatePickerField,mountTimePickerField,parseCivilDate,formatCivilDate}=await import('../../dist/index.js');
   const form=document.querySelector('#form'),before=document.createElement('button'),after=document.createElement('button'),host=document.createElement('div');
   before.type=after.type='button';before.textContent='Before wheel';after.textContent='After wheel';host.style.width='360px';form.append(before,host,after);
   const events=[],format=value=>value instanceof Date?formatCivilDate(value):value;
   const onChange=(value,reason)=>events.push([format(value),reason]);
   const binding=kind==='date'?mountDatePickerField(host,{name:'wheel',label:'Inline date',format:'iso',value:parseCivilDate('2026-07-14'),options:{view:'wheel',locale:'en-US',inline:true,now:()=>parseCivilDate('2026-07-14')},onChange}):mountTimePickerField(host,{name:'wheel',label:'Inline time',value:'09:30',options:{locale:'en-US',inline:true,minuteStep:15},onChange});
   window.wheelPaint={read:()=>({value:format(binding.value),form:new FormData(form).get('wheel'),events:events.slice()})};
  },{theme,kind});
  expect(await page.evaluate(()=>matchMedia('(forced-colors: active)').matches)).toBe(forced);
  await verifyWheelFocusPaint(page,kind,info);
 });
}

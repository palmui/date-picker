import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const moduleUrl = new URL('../dist/civil.js', import.meta.url).href;
function inZone(TZ, code) {
  const result = spawnSync(process.execPath, ['--input-type=module', '-e',
    'import assert from "node:assert/strict"; import {parseCivilDate,formatCivilDate,shiftCivilDate,startOfCivilWeek} from '+JSON.stringify(moduleUrl)+';'+code],
    {env:{...process.env,TZ}, encoding:'utf8',timeout:5000});
  assert.equal(result.status, 0, result.stderr || String(result.error));
}
test('civil day shifts reject an unavailable nominal target in both directions', () => {
  inZone('Pacific/Apia', `
    const before=parseCivilDate('2011-12-29'), after=parseCivilDate('2011-12-31');
    assert.equal(parseCivilDate('2011-12-30'),undefined);
    assert.throws(()=>shiftCivilDate(before,1),RangeError);
    assert.throws(()=>shiftCivilDate(after,-1),RangeError);
    assert.equal(formatCivilDate(shiftCivilDate(before,2)),'2011-12-31');
    assert.equal(formatCivilDate(shiftCivilDate(after,-2)),'2011-12-29');
    assert.throws(()=>startOfCivilWeek(after,5),RangeError);
  `);
});
test('civil day shifts cross ordinary DST, year and Gregorian cycle boundaries', () => {
  inZone('America/New_York', `
    for(const [date,days,target] of [['2024-03-09',1,'2024-03-10'],['2024-11-02',2,'2024-11-04'],['0399-12-31',1,'0400-01-01'],['0000-02-28',1,'0000-02-29'],['2000-02-29',-1,'2000-02-28']]){
      assert.equal(formatCivilDate(shiftCivilDate(parseCivilDate(date),days)),target);
    }
    const second=new Date('2024-11-03T06:30:00Z');
    assert.equal(shiftCivilDate(second,0).getTime(),second.getTime());
    assert.throws(()=>shiftCivilDate(second,Number.MAX_SAFE_INTEGER),RangeError);
  `);
});

test('civil arithmetic follows independent Gregorian month boundaries and preserves caller dates',()=>{
 inZone('UTC',`
  const key=(y,m,d)=>String(y).padStart(4,'0')+'-'+String(m).padStart(2,'0')+'-'+String(d).padStart(2,'0');
  // Independent month lengths, including the century and 400-year rules.
  for(const year of [0,1,4,99,100,399,400,1582,1899,1900,1999,2000,2023,2024,2100,2400,9998]){
   const leap=year%4===0&&(year%100!==0||year%400===0);
   const lengths=[31,leap?29:28,31,30,31,30,31,31,30,31,30,31];
   for(let month=1;month<=12;month++){
    const last=key(year,month,lengths[month-1]);
    const following=month===12?key(year+1,1,1):key(year,month+1,1);
    const date=parseCivilDate(last),before=date.getTime();
    const next=shiftCivilDate(date,1);
    assert.equal(formatCivilDate(next),following,last);
    assert.equal(formatCivilDate(shiftCivilDate(next,-1)),last);
    assert.notEqual(next,date);assert.equal(date.getTime(),before);
    assert.equal(parseCivilDate(key(year,month,lengths[month-1]+1)),undefined);
   }
  }
  for(const days of [0.5,-0.5,NaN,Infinity,-Infinity,Number.MAX_SAFE_INTEGER+1])
   assert.throws(()=>shiftCivilDate(parseCivilDate('2026-07-14'),days),RangeError);
  assert.throws(()=>shiftCivilDate(new Date(NaN),0),RangeError);
  for(const value of [new Date(NaN),new Date(-62198755200000),new Date(253402300800000)])
   assert.throws(()=>formatCivilDate(value),RangeError);
 `);
});
test('civil shifts cross ordinary daylight-saving transitions without converting dates to UTC',()=>{
 for(const [zone,date,next,previous] of [
  ['Europe/Stockholm','2026-03-29','2026-03-30','2026-03-28'],
  ['Europe/Stockholm','2026-10-25','2026-10-26','2026-10-24'],
  ['America/New_York','2026-03-08','2026-03-09','2026-03-07'],
  ['America/New_York','2026-11-01','2026-11-02','2026-10-31'],
 ]){
  inZone(zone,`
   const date=parseCivilDate(${JSON.stringify(date)}),before=date.getTime();
   const a=shiftCivilDate(date,1),b=shiftCivilDate(date,-1),same=shiftCivilDate(date,0);
   assert.equal(formatCivilDate(a),${JSON.stringify(next)});
   assert.equal(formatCivilDate(b),${JSON.stringify(previous)});
   assert.equal(date.getTime(),before);assert.equal(same.getTime(),before);assert.notEqual(same,date);
   assert.equal(formatCivilDate(shiftCivilDate(a,-1)),${JSON.stringify(date)});
   assert.equal(formatCivilDate(shiftCivilDate(b,1)),${JSON.stringify(date)});
  `);
 }
});

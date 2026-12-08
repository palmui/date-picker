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

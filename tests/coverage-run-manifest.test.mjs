import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { collectPassedCaptures, CDP_RETENTION_TAG, CDP_RETENTION_REASON } from '../scripts/coverage-run-manifest.mjs';

const attachment = path => ({ name:'palmui-browser-coverage', path, contentType:'application/json' });
const passed = path => ({ status:'expected', expectedStatus:'passed', results:[{ status:'passed', attachments:[attachment(path)] }] });
const skipped = () => ({ status:'skipped', expectedStatus:'skipped', annotations:[{type:'coverage-exclusion',description:CDP_RETENTION_REASON}], results:[{ status:'skipped', attachments:[] }] });
const cdpTag=CDP_RETENTION_TAG.slice(1);
const spec = (title, value, tags=[]) => ({ title, file:'lifecycle.spec.mjs', tags, tests:[value] });
const report = (specs, stats={ expected:specs.length, unexpected:0, flaky:0, skipped:0 }) => ({
  stats, errors:[], suites:[{title:'suite',specs:[],suites:[{title:'nested',specs}]}]
});

test('every successful test including portable lifecycle contributes exactly one capture; only tagged CDP tests are excluded',()=>{
  const run=report([
    spec('ordinary',passed('/tmp/first.json')),
    spec('portable lifecycle',passed('/tmp/lifecycle.json')),
    spec('heap retention',skipped(),[cdpTag]),
    spec('DOM counters',skipped(),[cdpTag]),
  ],{expected:2,unexpected:0,flaky:0,skipped:2});
  assert.deepEqual(collectPassedCaptures(run),{
    paths:['/tmp/first.json','/tmp/lifecycle.json'].map(path=>resolve(path)),
    passed:2,skipped:2,exclusions:['heap retention','DOM counters'].map(title=>({file:'lifecycle.spec.mjs',title,reason:CDP_RETENTION_REASON}))
  });
});
test('a passing test without its own valid file capture is rejected',()=>{
  for(const attachments of [[],[{name:'screenshot',path:'/tmp/image.png'}],[{name:'palmui-browser-coverage',contentType:'application/json',body:'{}'}],[{name:'palmui-browser-coverage',path:'/tmp/file.json',contentType:'text/plain'}]]){
    const value=passed('/tmp/first.json');value.results[0].attachments=attachments;
    assert.throws(()=>collectPassedCaptures(report([spec('missing capture',value)])),/exactly one coverage attachment/);
  }
});
test('duplicate capture paths or multiple attachments cannot replace missing test evidence',()=>{
  assert.throws(()=>collectPassedCaptures(report([spec('first',passed('/tmp/shared.json')),spec('second',passed('/tmp/shared.json'))])),/Duplicate coverage attachment/);
  const duplicate=passed('/tmp/first.json');duplicate.results[0].attachments.push(attachment('/tmp/second.json'));
  assert.throws(()=>collectPassedCaptures(report([spec('double',duplicate)])),/exactly one coverage attachment/);
});
test('unexpected or retried results are rejected, even when a capture exists',()=>{
  for(const change of [
    value=>value.status='unexpected',
    value=>value.expectedStatus='failed',
    value=>value.results[0].status='failed',
    value=>value.results.unshift({status:'failed',attachments:[]}),
    value=>value.results.push({status:'passed',attachments:[attachment('/tmp/second.json')]}),
  ]){
    const value=passed('/tmp/first.json');change(value);
    assert.throws(()=>collectPassedCaptures(report([spec('not a clean pass',value)])),/not a single successful attempt/);
  }
});
test('an unexplained skip or accidentally instrumented CDP test is rejected',()=>{
  const stats={expected:1,unexpected:0,flaky:0,skipped:1};
  assert.throws(()=>collectPassedCaptures(report([spec('ordinary',passed('/tmp/first.json')),spec('unexplained',skipped())],stats)),/Unexplained coverage skip/);
  assert.throws(()=>collectPassedCaptures(report([spec('CDP mistakenly ran',passed('/tmp/first.json'),[cdpTag])])),/must be excluded/);
  const value=skipped();value.results[0].attachments.push(attachment('/tmp/cdp.json'));
  assert.throws(()=>collectPassedCaptures(report([spec('CDP coverage capture',value,[cdpTag])],{expected:0,unexpected:0,flaky:0,skipped:1})),/must be excluded/);
  const undocumented=skipped();undocumented.annotations=[];
  assert.throws(()=>collectPassedCaptures(report([spec('Undocumented CDP skip',undocumented,[cdpTag])],{expected:0,unexpected:0,flaky:0,skipped:1})),/must be excluded/);
});
test('empty, truncated or inconsistent reports cannot claim complete capture coverage',()=>{
  assert.throws(()=>collectPassedCaptures(report([])),/No successful coverage captures/);
  assert.throws(()=>collectPassedCaptures(report([spec('first',passed('/tmp/first.json'))],{expected:2,unexpected:0,flaky:0,skipped:0})),/inconsistent test totals/);
  assert.throws(()=>collectPassedCaptures(report([spec('first',passed('/tmp/first.json'))],{expected:1,unexpected:0,flaky:1,skipped:0})),/inconsistent test totals/);
  assert.throws(()=>collectPassedCaptures({...report([spec('first',passed('/tmp/first.json'))]),errors:[{message:'worker failure'}]}),/Test run contains errors/);
});

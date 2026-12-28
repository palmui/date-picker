import { markerNames, retentionAudit } from '../heap-retention.mjs';
import { CDP_RETENTION_TAG, CDP_RETENTION_REASON } from '../../scripts/coverage-run-manifest.mjs';
import { test, expect } from './coverage-fixture.mjs';

test.use({ reducedMotion:'no-preference', timezoneId:'UTC' });
// Coverage instrumentation can retain script state. Keep the CDP memory
// probes in the normal Chromium run, with explicit skips in the coverage run.
const cdpTest=process.env.PALMUI_BROWSER_COVERAGE==='1'?test.skip:test;
const cdpDetails={tag:CDP_RETENTION_TAG,annotation:{type:'coverage-exclusion',description:CDP_RETENTION_REASON}};
async function fixture(page){
 await page.goto('/tests/browser/lifecycle.html');
 await expect(page.locator('body')).toHaveAttribute('data-ready','true');
}

test('native and editable pickers release resources after active mount, reopen and destroy',async({page})=>{
 test.setTimeout(60_000);
 await fixture(page);
    const result = await page.evaluate(async () => {
      const records = []
      const frames = new Set(), timers = new Set(), observations = new Map()
      const nativeAdd = EventTarget.prototype.addEventListener
      const nativeRemove = EventTarget.prototype.removeEventListener
      const nativeFrame = window.requestAnimationFrame.bind(window)
      const nativeCancel = window.cancelAnimationFrame.bind(window)
      const nativeTimeout = window.setTimeout.bind(window)
      const nativeClear = window.clearTimeout.bind(window)
      const NativeObserver = window.ResizeObserver
      const capture = options => typeof options === 'boolean' ? options : Boolean(options?.capture)
      const external = target => target === window || target === document || target === window.visualViewport || target instanceof ShadowRoot || (typeof MediaQueryList !== 'undefined' && target instanceof MediaQueryList)
      const active = record => !record.removed && !record.signal?.aborted
      const count = () => ({
        listeners: records.filter(active).length,
        observations: [...observations.values()].reduce((sum, targets) => sum + targets.size, 0),
        frames: frames.size, timers: timers.size,
      })
      EventTarget.prototype.addEventListener = function(type, callback, options) {
        const result = nativeAdd.call(this, type, callback, options)
        if (callback && external(this) && !options?.signal?.aborted &&
          !records.some(record => active(record) && record.target === this && record.type === type && record.callback === callback && record.capture === capture(options))) {
          records.push({ target: this, type, callback, capture: capture(options), signal: options?.signal, removed: false })
        }
        return result
      }
      EventTarget.prototype.removeEventListener = function(type, callback, options) {
        for (const record of records) {
          if (active(record) && record.target === this && record.type === type && record.callback === callback && record.capture === capture(options)) record.removed = true
        }
        return nativeRemove.call(this, type, callback, options)
      }
      window.requestAnimationFrame = callback => {
        const id = nativeFrame(timestamp => { frames.delete(id); callback(timestamp) })
        frames.add(id); return id
      }
      window.cancelAnimationFrame = id => { frames.delete(id); nativeCancel(id) }
      window.setTimeout = (callback, delay, ...args) => {
        const id = nativeTimeout((...values) => { timers.delete(id); callback(...values) }, delay, ...args)
        timers.add(id); return id
      }
      window.clearTimeout = id => { timers.delete(id); nativeClear(id) }
      if (NativeObserver) window.ResizeObserver = class extends NativeObserver {
        observe(target, options) {
          super.observe(target, options)
          if (!observations.has(this)) observations.set(this, new Set())
          observations.get(this).add(target)
        }
        unobserve(target) { super.unobserve(target); observations.get(this)?.delete(target) }
        disconnect() { super.disconnect(); observations.delete(this) }
      }
      const failures = [], peaks = { listeners: 0, observations: 0, frames: 0, timers: 0 }
      const changes = { count: 0 }
      let cycles = 0
      try {
        for (const family of ['native-wheel', 'native-calendar', 'native-time', 'native-period', 'wheel', 'calendar-time', 'range', 'calendar', 'time', 'period']) {
          for (let i = 0; i < 6; i++) {
            const binding = window.exercisePicker(family, [null, 'open', 'closed'][i % 3], changes)
            const before = count()
            for (const key of Object.keys(peaks)) peaks[key] = Math.max(peaks[key], before[key])
            binding.finish()
            const remaining = count()
            if (Object.values(remaining).some(Boolean)) failures.push({ family, i, remaining })
            cycles++
          }
        }
        const before = changes.count
        await new Promise(resolve => nativeTimeout(resolve, 800))
        return { cycles, failures, peaks, final: count(), lateChanges: changes.count - before }
      } finally {
        EventTarget.prototype.addEventListener = nativeAdd
        EventTarget.prototype.removeEventListener = nativeRemove
        window.requestAnimationFrame = nativeFrame
        window.cancelAnimationFrame = nativeCancel
        window.setTimeout = nativeTimeout
        window.clearTimeout = nativeClear
        window.ResizeObserver = NativeObserver
        records.length = 0
      }
    })

    console.log('Palm lifecycle resources:', JSON.stringify(result));
    expect(result.cycles).toBe(60);
    expect(result.failures).toEqual([]);
    expect(result.final).toEqual({listeners:0,observations:0,frames:0,timers:0});
    expect(result.lateChanges).toBe(0);
    for(const key of ['listeners','observations','frames','timers'])expect(result.peaks[key],key).toBeGreaterThan(0);
});

cdpTest('Chromium DOM counters remain bounded after repeated native and editable lifecycle operations',cdpDetails,async({page,browserName})=>{
 test.skip(browserName!=='chromium','CDP counters are available only in Chromium');
 test.setTimeout(60_000);
 await fixture(page);
 const session=await page.context().newCDPSession(page);
 const batch=async count=>{
   await page.evaluate(count=>{
     const changes={count:0};
     const families=['native-wheel','native-calendar','native-time','native-period','wheel','calendar-time','range','calendar','time','period'];
     for(let i=0;i<count;i++)window.exercisePicker(families[i%families.length],null,changes).finish();
   },count);
   await page.waitForTimeout(100);
   await session.send('HeapProfiler.collectGarbage');
   await session.send('HeapProfiler.collectGarbage');
   return session.send('Memory.getDOMCounters');
 };
 try{
   const baseline=await batch(10),first=await batch(50),second=await batch(50);
   console.log('Palm Chromium DOM counters:',JSON.stringify({baseline,first,second,cycles:110}));
   expect(second.documents).toBeLessThanOrEqual(baseline.documents+1);
   expect(second.nodes).toBeLessThanOrEqual(baseline.nodes+100);
   expect(second.jsEventListeners).toBeLessThanOrEqual(baseline.jsEventListeners+12);
 }finally{await session.detach();}
});


cdpTest('Chromium heap snapshots release native and editable bindings, elements and callbacks',cdpDetails,async({page,browserName})=>{
 test.skip(browserName!=='chromium','CDP heap snapshots are available only in Chromium');
 test.setTimeout(120_000);
 await fixture(page);
 const session=await page.context().newCDPSession(page);
 try{
   const families=['native-wheel','native-calendar','native-time','native-period','wheel','calendar-time','range','calendar','time','period'];
   const result=await retentionAudit(page,session,families,60);
   console.log('Palm heap retention audit:',JSON.stringify(result));
   for(const name of markerNames){
     expect(result.baseline.counts[name],name+' baseline').toBe(0);
     expect(result.live.counts[name],name+' positive control').toBe(families.length);
     for(const snapshot of [result.released,...result.batches])expect(snapshot.counts[name],name+' retained after destruction').toBe(0);
   }
   for(const name of Object.keys(result.baseline.counts)){
     for(const snapshot of [result.released,...result.batches])expect(snapshot.counts[name],name+' object count grew').toBeLessThanOrEqual(result.baseline.counts[name]);
   }
 }finally{await session.detach();}
});

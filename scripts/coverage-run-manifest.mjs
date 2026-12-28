import { resolve } from 'node:path';

export const CDP_RETENTION_TAG = '@coverage-excluded-cdp-retention';
export const CDP_RETENTION_REASON = 'Run heap and DOM retention probes without V8 coverage instrumentation';

/** Reconcile the complete instrumented Chromium run, not a count of files on disk. */
export function collectPassedCaptures(report) {
  const paths = [], seen = new Set(), exclusions = [];
  if (report.errors?.length) throw new Error('Test run contains errors');
  function visit(suite) {
    for (const spec of suite.specs ?? []) {
      for (const test of spec.tests) {
        // The Playwright JSON reporter strips the leading @ from spec tags.
        const excluded = spec.tags?.includes(CDP_RETENTION_TAG.slice(1));
        const result = test.results[0];
        if (excluded) {
          if (!test.annotations?.some(entry=>entry.type==='coverage-exclusion'&&entry.description===CDP_RETENTION_REASON) ||
              test.status !== 'skipped' || test.expectedStatus !== 'skipped' || test.results.length !== 1 || result?.status !== 'skipped' ||
              (result.attachments ?? []).some(entry => entry.name === 'palmui-browser-coverage')) {
            throw new Error('CDP retention test must be excluded from coverage instrumentation: ' + spec.title);
          }
          exclusions.push({ file: spec.file ?? suite.file, title: spec.title, reason: CDP_RETENTION_REASON });
          continue;
        }
        if (test.status === 'skipped') throw new Error('Unexplained coverage skip: ' + spec.title);
        if (test.status !== 'expected' || test.expectedStatus !== 'passed' || test.results.length !== 1 || result?.status !== 'passed') {
          throw new Error('Coverage test is not a single successful attempt: ' + spec.title);
        }
        const captures = (result.attachments ?? []).filter(entry => entry.name === 'palmui-browser-coverage');
        if (captures.length !== 1 || captures[0].contentType !== 'application/json' || typeof captures[0].path !== 'string' || !captures[0].path) {
          throw new Error('Expected exactly one coverage attachment: ' + spec.title);
        }
        const path = resolve(captures[0].path);
        if (seen.has(path)) throw new Error('Duplicate coverage attachment: ' + path);
        seen.add(path); paths.push(path);
      }
    }
    for (const child of suite.suites ?? []) visit(child);
  }
  for (const suite of report.suites) visit(suite);
  if (!paths.length) throw new Error('No successful coverage captures');
  if (paths.length !== report.stats.expected || exclusions.length !== report.stats.skipped || report.stats.unexpected !== 0 || report.stats.flaky !== 0) {
    throw new Error('Coverage run has inconsistent test totals');
  }
  return { paths, passed: paths.length, skipped: exclusions.length, exclusions };
}

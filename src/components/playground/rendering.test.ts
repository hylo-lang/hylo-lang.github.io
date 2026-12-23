import type { Diagnostic } from '@hylo-lang/hylo-wasm';
import { expect, test } from 'vitest';
import { describeFailure, filterIRFunctions, renderedParts } from './rendering';

// Function headers as the compiler prints them.
const ir = `fun main(set %p0: Int32) {
b0:
  return
}

fun factorial(_:)(sink %p0: Int32, set %p1: Int32) {
b0:
  return
}

fun Int32.infix+(_:)(let %p0: Int32, let %p1: Int32, set %p2: Int32) {
b0:
  return
}`;

test('filterIRFunctions keeps every function when asked for none', () => {
  expect(filterIRFunctions(ir, [])).toBe(ir);
});

test('filterIRFunctions keeps the functions named, with or without their labels', () => {
  expect(filterIRFunctions(ir, ['main'])).toBe(ir.split('\n\n')[0]);
  expect(filterIRFunctions(ir, ['factorial'])).toBe(ir.split('\n\n')[1]);
  expect(filterIRFunctions(ir, ['main', 'Int32.infix+'])).toBe([ir.split('\n\n')[0], ir.split('\n\n')[2]].join('\n\n'));
});

test('filterIRFunctions keeps everything rather than nothing when no function matches', () => {
  expect(filterIRFunctions(ir, ['absent'])).toBe(ir);
});

test('describeFailure says which stage did not finish within the time limit', () => {
  const compilation = { diagnostics: [], artifacts: {}, milliseconds: 0 };
  const stopped = (run: 'failed' | 'skipped', frontEnd: 'done' | 'failed') => ({
    compilation,
    execution: null,
    stages: { 'front-end': frontEnd, 'back-end': run === 'failed' ? 'done' : 'skipped', run },
  } as const);
  expect(describeFailure({ ...stopped('failed', 'done'), timedOut: 20 })).toBe(
    'The program did not finish within 20 seconds.',
  );
  expect(describeFailure({ ...stopped('skipped', 'failed'), timedOut: 1 })).toBe(
    'Compilation did not finish within 1 second.',
  );
});

test('renderedParts splits a diagnostic and its notes at their locations, keeping all the text', () => {
  const at = { line: 1, column: 1, endLine: 1, endColumn: 1 };
  const note: Diagnostic = {
    ...at,
    level: 'note',
    message: 'declared here',
    file: 'lib/point.hylo',
    rendered: 'lib/point.hylo:2.3-5.1: note: declared here\n  type P {\n  ~~~~~~~~\n',
    notes: [],
  };
  const error: Diagnostic = {
    ...at,
    level: 'error',
    message: "undefined symbol 'nope'",
    file: 'main.hylo',
    rendered: `main.hylo:4.11-15: error: undefined symbol 'nope'\n  let y = nope\n          ~~~~\n${note.rendered}`,
    notes: [note],
  };
  const parts = renderedParts(error);
  expect(parts.map((p) => p.location + p.rest).join('')).toBe(error.rendered);
  expect(parts.map((p) => [p.diagnostic, p.location])).toEqual([
    [error, 'main.hylo:4.11-15'],
    [note, 'lib/point.hylo:2.3-5.1'],
  ]);
});

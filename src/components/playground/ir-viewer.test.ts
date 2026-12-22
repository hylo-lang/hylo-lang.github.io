import { IRModule } from '@hylo-lang/ir-core';
import { expect, test } from 'vitest';
import { highlight } from './highlight';
import { nameDecorations } from './ir-viewer';

test.each([
  ['hylo', 'hylo-ir', 'fun f(let %p0: S) {\n%b0:\n  %r0 = property "é𝄞" of %p0 as T\n}'],
  ['llvm', 'llvm', 'define i32 @f(i32 %0, i32 %"a b") {\n  br label %2\n\n2:\n  ret i32 %"a b"\n}'],
] as const)('every name of %s IR is wrapped, whatever its tokens', async (dialect, language, ir) => {
  const occurrences = new IRModule(ir, dialect).occurrences.flat();
  const html = await highlight(ir, language, nameDecorations(occurrences));
  const parts = html.split('<span class="pg-ir-name"').slice(1);
  // The text from the start of each name, without markup.
  const shown = parts.map((p) =>
    p.slice(p.indexOf('>') + 1).replace(/<[^>]*>?/g, '').replaceAll('&quot;', '"'),
  );
  const lines = ir.split('\n');
  expect(shown).toHaveLength(occurrences.length);
  for (const [i, o] of occurrences.entries()) {
    expect(shown[i].startsWith(lines[o.line].slice(o.start, o.end))).toBe(true);
  }
});

// @vitest-environment happy-dom
import { IRModule } from '@hylo-lang/ir-core';
import { beforeEach, describe, expect, test } from 'vitest';
import { highlight } from './highlight';
import { irViewer, wrapNames } from './ir-viewer';

test.each([
  ['hylo', 'hylo-ir', 'fun f(let %p0: S) {\n%b0:\n  %r0 = property "é𝄞" of %p0 as T\n}'],
  ['llvm', 'llvm', 'define i32 @f(i32 %0, i32 %"a b") {\n  br label %2\n\n2:\n  ret i32 %"a b"\n}'],
] as const)('exactly the names of %s IR are wrapped', async (dialect, language, ir) => {
  const { occurrences } = new IRModule(ir, dialect);
  const code = document.createElement('div');
  code.innerHTML = await highlight(ir, language, [wrapNames(occurrences)]);
  const lines = ir.split('\n');
  expect([...code.querySelectorAll('.line')].map((l) => l.textContent)).toEqual(lines);
  expect([...code.querySelectorAll('.pg-ir-name')].map((n) => n.textContent)).toEqual(
    occurrences.flat().map((o) => lines[o.line].slice(o.start, o.end)),
  );
});

describe('A view of IR', () => {
  const ir = `fun f(let %p0: S) {
%b0:
  %r0 = access [let] %p0
  %r1 = end %r0
  %r2 = return
}`;
  let view: HTMLElement;
  const names = () => [...view.querySelectorAll<HTMLElement>('.pg-ir-name')];
  /** Returns the text of the names having `attribute`. */
  const having = (attribute: string) =>
    names()
      .filter((n) => n.hasAttribute(attribute))
      .map((n) => n.textContent);
  const press = (key: string) =>
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

  beforeEach(async () => {
    view = await irViewer(ir, 'hylo', 'hylo-ir');
    document.body.replaceChildren(view);
  });

  test('a click shows the chain of a name, and another hides it', () => {
    // The use of `%p0` in the definition of `%r0`.
    names()[3].click();
    expect(having('aria-pressed')).toEqual(['%p0']);
    expect(having('data-in-chain')).toEqual(['%p0', '%r0', '%p0', '%r1', '%r0']);
    expect(having('data-picked-value')).toEqual(['%p0', '%p0']);
    const faded = [...view.querySelectorAll('.line')].map((l) => l.hasAttribute('data-faded'));
    expect(faded).toEqual([false, true, false, false, true, true]);
    // Those of the chain, and that of `%b0`, which the lane of `%p0` crosses.
    expect(view.querySelectorAll('.pg-ir-lanes svg')).toHaveLength(4);

    names()[3].click();
    expect(having('data-in-chain')).toEqual([]);
    expect(view.querySelectorAll('[data-faded], .pg-ir-lanes svg')).toHaveLength(0);
  });

  test('the keyboard moves between names, and shows and hides chains', () => {
    expect(having('tabindex')).toHaveLength(names().length);
    const reachable = () => names().filter((n) => n.tabIndex === 0);
    expect(reachable()).toEqual([names()[0]]);
    names()[0].focus();
    // To `%b0`, `%r0`, the use of `%p0` on the same line, and that of `%r0` below it.
    for (const [key, index] of [
      ['ArrowDown', 1],
      ['ArrowDown', 2],
      ['ArrowRight', 3],
      ['ArrowDown', 5],
      ['End', 6],
      ['Home', 0],
    ] as const) {
      press(key);
      expect(document.activeElement).toBe(names()[index]);
      expect(reachable()).toEqual([names()[index]]);
    }
    press('Enter');
    expect(having('aria-pressed')).toEqual(['%p0']);
    press('Escape');
    expect(having('aria-pressed')).toEqual([]);
  });

  test('text without names is shown', async () => {
    const empty = await irViewer('', 'hylo', 'hylo-ir');
    expect(empty.textContent).toBe('');
  });
});

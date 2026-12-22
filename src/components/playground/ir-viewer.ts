/**
 * Views of IR in which clicking a register, parameter or block shows its def-use chain: what its
 * value was computed from and what is computed from it, as lanes beside the code and coloured
 * names, the rest being faded. Clicking it again, or Escape, hides the chain.
 *
 * The names are one stop of the Tab key, within which the arrow keys move and Enter picks.
 *
 * The analysis and the drawing of the lanes are those of Hylo's extension of Visual Studio Code.
 */
import { IRModule, Slice, type Dialect, type Occurrence } from '@hylo-lang/ir-core';
import {
  columnWidth,
  distanceColor,
  hintSVG,
  laneGeometry,
  laneSVG,
  sliceView,
} from '@hylo-lang/ir-core/view';
import type { DecorationItem } from 'shiki/core';
import { highlight } from './highlight';

/** What the first lines of the lane column say while no chain is shown. */
const HINT = ['Click a register', 'to show its', 'use-def chain'];

/** The height of a line in the lanes' coordinates, which `playground.css` scales to the text. */
const LINE_HEIGHT = 22.4;

/**
 * Returns the colour of signed distance `d` from the value picked, which `playground.css` mixes
 * with `--pg-ir-ink` to suit the page's theme.
 */
const color = (d: number): string => `color-mix(in oklab, ${distanceColor(d)}, var(--pg-ir-ink))`;

/** Returns an element showing `text`, IR in `dialect` highlighted as `language`. */
export async function irViewer(
  text: string,
  dialect: Dialect,
  language: string,
): Promise<HTMLElement> {
  const module = new IRModule(text, dialect);
  const occurrences = module.occurrences.flat();
  const code = document.createElement('div');
  code.className = 'pg-code pg-ir';
  code.style.setProperty('--pg-ir-column', `${columnWidth / LINE_HEIGHT}`);
  code.innerHTML = await highlight(text, language, nameDecorations(occurrences));
  new IRViewer(code, occurrences);
  return code;
}

/** Returns the decorations making an element of each of `occurrences` in highlighted code. */
export function nameDecorations(occurrences: readonly Occurrence[]): DecorationItem[] {
  return occurrences.map((o, i) => ({
    start: { line: o.line, character: o.start },
    end: { line: o.line, character: o.end },
    alwaysWrap: true,
    properties: { class: 'pg-ir-name', role: 'button', tabindex: '-1', 'data-occurrence': `${i}` },
  }));
}

/** The behaviour of the element that `irViewer` returns, which its listeners keep alive. */
class IRViewer {
  readonly #occurrences: readonly Occurrence[];
  /** The element of each occurrence. */
  readonly #names: HTMLElement[];
  /** The element of each line. */
  readonly #lines: HTMLElement[];
  /** The lane column of each line. */
  readonly #columns: HTMLElement[];
  /** The index of the occurrence whose chain is shown, or -1. */
  #picked = -1;
  /** The index of the occurrence that the Tab key reaches. */
  #current = 0;

  constructor(code: HTMLElement, occurrences: readonly Occurrence[]) {
    this.#occurrences = occurrences;
    this.#names = [...code.querySelectorAll<HTMLElement>('.pg-ir-name')];
    this.#lines = [...code.querySelectorAll<HTMLElement>('.line')];
    this.#columns = this.#lines.map((line) => {
      const column = document.createElement('span');
      column.className = 'pg-ir-lanes';
      column.ariaHidden = 'true';
      line.prepend(column);
      return column;
    });
    this.#setCurrent(0);
    this.#show(-1);

    code.addEventListener('click', (event) => {
      const i = this.#indexOf(event.target);
      // Not when the click selects text: by dragging, or as the second or third of a click.
      if (i === -1 || event.detail > 1 || document.getSelection()?.isCollapsed === false) return;
      this.#pick(i);
    });
    code.addEventListener('keydown', (event) => this.#handleKey(event));
  }

  /** Returns the index of the occurrence whose name contains `target`, or -1. */
  #indexOf(target: EventTarget | null): number {
    const name = target instanceof Element && target.closest<HTMLElement>('.pg-ir-name');
    return name ? Number(name.dataset.occurrence) : -1;
  }

  #handleKey(event: KeyboardEvent): void {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    if (event.key === 'Escape') {
      if (this.#picked === -1) return;
      this.#show(-1);
    } else {
      const i = this.#indexOf(event.target);
      if (i === -1) return;
      if (event.key === 'Enter' || event.key === ' ') this.#pick(i);
      else {
        const next = this.#neighbour(i, event.key);
        if (next === undefined) return;
        this.#setCurrent(next);
        this.#names[next].focus();
      }
    }
    event.preventDefault();
    event.stopPropagation();
  }

  /** Returns the index of the occurrence to which `key` moves from the one at `i`, if any. */
  #neighbour(i: number, key: string): number | undefined {
    const { line, start } = this.#occurrences[i];
    /** Returns the occurrence of the line of the one at `j` that is closest to the column. */
    const closest = (j: number) => {
      const candidates = [...this.#occurrences.keys()].filter(
        (k) => this.#occurrences[k].line === this.#occurrences[j].line,
      );
      const distance = (k: number) => Math.abs(this.#occurrences[k].start - start);
      return candidates.reduce((a, b) => (distance(b) < distance(a) ? b : a));
    };
    const last = this.#occurrences.length - 1;
    switch (key) {
      case 'ArrowLeft':
        return Math.max(0, i - 1);
      case 'ArrowRight':
        return Math.min(last, i + 1);
      case 'ArrowUp': {
        const j = this.#occurrences.findLastIndex((o) => o.line < line);
        return j === -1 ? i : closest(j);
      }
      case 'ArrowDown': {
        const j = this.#occurrences.findIndex((o) => o.line > line);
        return j === -1 ? i : closest(j);
      }
      case 'Home':
        return 0;
      case 'End':
        return last;
    }
  }

  /** Makes the occurrence at `i` the one the Tab key reaches. */
  #setCurrent(i: number): void {
    this.#names[this.#current]?.setAttribute('tabindex', '-1');
    this.#names[i]?.setAttribute('tabindex', '0');
    this.#current = i;
  }

  /** Shows the chain of the occurrence at `i`, or hides it if it is shown. */
  #pick(i: number): void {
    this.#setCurrent(i);
    this.#show(i === this.#picked ? -1 : i);
  }

  /** Shows the chain of the occurrence at `i`, or how to show one if `i` is -1. */
  #show(i: number): void {
    this.#names[this.#picked]?.removeAttribute('aria-pressed');
    this.#names[i]?.setAttribute('aria-pressed', 'true');
    this.#picked = i;

    const slice = i === -1 ? undefined : new Slice(this.#occurrences[i].value);
    const view = slice && sliceView(slice);
    for (const [j, name] of this.#names.entries()) {
      const distance = view?.names.get(this.#occurrences[j]);
      name.toggleAttribute('data-in-chain', distance !== undefined);
      name.toggleAttribute('data-picked-value', distance === 0);
      if (distance === undefined) name.style.removeProperty('--pg-ir-color');
      else name.style.setProperty('--pg-ir-color', color(distance));
    }
    const geometry = laneGeometry(view?.laneCount ?? 0, LINE_HEIGHT);
    for (const [l, line] of this.#lines.entries()) {
      const distance = slice?.lineDistance.get(l);
      line.toggleAttribute('data-faded', slice !== undefined && distance === undefined);
      const marks = view?.marks.get(l);
      const hint = slice === undefined ? HINT[l] : undefined;
      if (marks) this.#columns[l].innerHTML = laneSVG(marks, distance ?? 0, geometry, color);
      else if (hint) this.#columns[l].innerHTML = hintSVG(hint, LINE_HEIGHT, 'currentColor');
      else this.#columns[l].replaceChildren();
    }
  }
}

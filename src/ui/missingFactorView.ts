import { el } from './dom';
import { blankAnswerBoxes } from './blankProblemView';
import type { ProblemViewModel } from './problemView';

/**
 * A stacked division shown as the missing factor on one line: `3 × [ ][ ][ ] = 516` for `516 ÷ 3`. It is only a different
 * way of asking the same division: the answer is still the quotient, so scoring, hints, Pass and entry are untouched. The
 * answer boxes are the blank view's (`maxAnswerLength(p)` of them, so the count never hints at the answer).
 * `data-role` bottom / top / op stay the divisor, the dividend and a hidden `÷` (tests and layout scripts read them as for a
 * division); the visible sign is `×`. There is deliberately no `data-shape`: this is not a blank shape.
 */
export function renderMissingFactor(container: HTMLElement, vm: ProblemViewModel): void {
  const { problem: p } = vm;
  const { blank, cols } = blankAnswerBoxes(vm);
  const term = (n: number, role: string) => el('span', { class: 'term', 'data-role': role }, String(n));
  // Roughly how many "em" of width the line needs, as the blank view works it out: a digit or box about 0.85em, two signs at ~1.5em.
  const chars = cols + String(p.a).length + String(p.b).length;
  const units = (chars * 0.85 + 2 * 1.5).toFixed(2);
  container.replaceChildren(el('div', { class: 'problem blank-problem', style: `--units: ${units}`, 'data-view': 'missing-factor' },
    el('div', { class: 'blank-line' },
      term(p.b, 'bottom'),
      el('span', { class: 'op' }, '×'),
      blank,
      el('span', { class: 'eq' }, '='),
      term(p.a, 'top'),
      el('span', { 'data-role': 'op', class: 'div-op-hidden' }, p.op))));
}

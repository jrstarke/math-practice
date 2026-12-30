import { digitsOf } from '../core/arith';
import { scratchColumns, type ProblemViewModel } from './problemView';
import { el } from './dom';

/**
 * Short division, stacked, in the notation on Wikipedia's "Short division" page: a row of answer boxes over the dividend's
 * digits, then `divisor ) dividend`, with each remainder carried to the next digit written as a small box raised in the gap
 * before that digit, inside the bracket (none before the first digit). Box c sits over the dividend digit of place c, so the
 * answer digit of that place lands over it and the ghost digits (numbered by place from the right) line up as they do in the
 * column view. Digits fill from the right like every other answer, so 345 ÷ 5 = 69 leaves the box over the 3 empty.
 * The small boxes live in an overlay (`.scratch-layer`) that shares the dividend row's columns and gaps, not inside
 * `[data-role="top"]`, so that element's text stays the dividend digits (tests and layout scripts read it).
 * `data-role` top / bottom / op are kept (the dividend, the divisor, and a hidden ÷).
 */
export function renderStackedDivision(container: HTMLElement, vm: ProblemViewModel): void {
  const { problem: p, entry, ghosts, highlight, phase } = vm;
  const dividend = digitsOf(p.a);
  const n = dividend.length;
  const boxes = new Set(scratchColumns(p));

  // A row of the dividend's digit columns, highest place on the left; the CSS puts the same gap between the cells of every row.
  const row = (attrs: Record<string, string>, cell: (c: number) => HTMLElement) => {
    const r = el('div', { ...attrs, class: `row ${attrs.class ?? ''}`.trim(), style: `--cols: ${n}` });
    for (let c = n - 1; c >= 0; c--) {
      const node = cell(c);
      node.classList.add('cell');
      node.dataset.col = String(c);
      if (highlight === c) node.classList.add('highlight');
      r.append(node);
    }
    return r;
  };

  const ghostRow = row({ 'data-role': 'ghosts', class: 'ghost-row' },
    c => (c in ghosts ? el('span', { class: 'ghost', 'data-ghost': c }, String(ghosts[c])) : el('span')));

  const typed = entry.answer;
  const answerClasses = ['answer-row'];
  if (entry.faded) answerClasses.push('faded');
  if (phase === 'correct') answerClasses.push('correct');
  if (entry.focus.kind === 'answer' && phase === 'answering') answerClasses.push('focused');
  const answer = row({ 'data-role': 'answer', class: answerClasses.join(' ') },
    c => el('span', {}, c < typed.length ? typed[typed.length - 1 - c] : ''));

  // Box c is the remainder carried into the digit of place c: it sits in the gap just before that digit (grid column n - c).
  const layer = el('div', { class: 'scratch-layer', style: `--cols: ${n}` });
  for (let c = n - 1; c >= 0; c--) {
    if (!boxes.has(c)) continue;
    const focused = entry.focus.kind === 'scratch' && entry.focus.column === c;
    layer.append(el('span', { class: `scratch inline${focused ? ' focused' : ''}`, 'data-scratch': c, style: `grid-column: ${n - c}` },
      el('span', { class: 'scratch-box' }, entry.scratch[c] ?? '')));
  }

  const dividendRow = row({ 'data-role': 'top', class: 'dividend' }, c => el('span', {}, String(dividend[c])));
  const line = el('div', { class: 'div-line' },
    el('span', { 'data-role': 'bottom', class: 'divisor' }, String(p.b)),
    el('span', { 'data-role': 'op', class: 'div-op-hidden' }, p.op),
    dividendRow, layer);

  container.replaceChildren(
    el('div', { class: 'problem stacked-division' },
      el('div', { class: 'answer-wrap' }, ghostRow, answer), line),
  );
}

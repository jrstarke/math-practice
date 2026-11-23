import { resultOf } from '../core/arith';
import { maxAnswerLength } from '../core/levels';
import { el } from './dom';
import { renderBlocks } from './pictureView';
import type { ProblemViewModel } from './problemView';

const words = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
const describe = (n: number) => `${words(Math.floor(n / 10), 'ten')} and ${words(n % 10, 'one')}`;

/**
 * How wide renderBlocks(n) draws, in units (styles.css: a rod is 1 unit wide with 0.15 between rods, the ones are a
 * 4.6-unit column, 0.7 between the two). The choices size their unit so the widest of the three fits its button.
 */
export function blocksSpan(n: number): number {
  const tens = Math.floor(n / 10), ones = n % 10;
  const rods = tens > 0 ? tens * 1.15 - 0.15 : 0;
  return ones > 0 ? rods + (tens > 0 ? 0.7 : 0) + 4.6 : rods;
}

/**
 * Draw a block problem's question (not its tap choices; see renderChoices). blocks-* forms show the two operands as
 * dashed block groups with the sign between; blocks-number ends `= [boxes]` using the same `.cell` answer row and ghost
 * row the blank shapes use (at least BLANK_MIN_BOXES boxes, so typing and Pass's ghost digits work unchanged);
 * number-blocks is just `a op b = ?`.
 */
export function renderBlockProblem(container: HTMLElement, vm: ProblemViewModel): void {
  const { problem: p, entry, ghosts, phase } = vm;
  const form = p.form ?? 'blocks-number';
  const sign = p.op === '-' ? '−' : '+';
  const op = () => el('span', { class: 'op', 'data-role': 'op' }, sign);
  const group = (n: number) => el('div', { class: 'group block-group', 'data-n': String(n) }, renderBlocks(n));
  const children: HTMLElement[] = [];

  if (form === 'number-blocks') {
    children.push(el('div', { class: 'block-sum' }, `${p.a} ${sign} ${p.b} = ?`));
  } else {
    children.push(group(p.a), op(), group(p.b));
    if (form === 'blocks-number') {
      const cols = maxAnswerLength(p);
      const answerClasses = ['answer-row', 'blank-boxes'];
      if (entry.faded) answerClasses.push('faded');
      if (phase === 'correct') answerClasses.push('correct');
      if (entry.focus.kind === 'answer' && phase === 'answering') answerClasses.push('focused');
      const typed = entry.answer;
      const row = el('div', { 'data-role': 'answer', class: answerClasses.join(' '), style: `--cols: ${cols}` });
      const ghostRow = el('div', { 'data-role': 'ghosts', class: 'blank-boxes ghost-row', style: `--cols: ${cols}` });
      for (let c = cols - 1; c >= 0; c--) {
        row.append(el('span', { class: 'cell', 'data-col': c }, c < typed.length ? typed[typed.length - 1 - c] : ''));
        ghostRow.append(c in ghosts
          ? el('span', { class: 'cell ghost', 'data-col': c, 'data-ghost': c }, String(ghosts[c]))
          : el('span', { class: 'cell', 'data-col': c }));
      }
      // '=' and the boxes stay together when the line wraps (a phone): never an '=' at a line's end with the boxes below.
      children.push(el('span', { class: 'block-tail' }, el('span', { class: 'eq' }, '='), el('div', { class: 'answer-wrap blank-wrap' }, ghostRow, row)));
    } else {
      children.push(el('span', { class: 'block-tail' }, el('span', { class: 'eq' }, '='), el('span', { class: 'eq' }, '?')));
    }
  }
  container.replaceChildren(el('div', {
    class: 'problem block-problem', 'data-form': form, 'data-op': p.op, 'data-a': String(p.a), 'data-b': String(p.b),
  }, el('div', { class: 'block-line' }, ...children)));
}

/** Fill the choices row: one big tap button per choice, each a block picture. Wrong and hinted-away picks are disabled and faded. */
export function renderChoices(host: HTMLElement, vm: ProblemViewModel): void {
  const { problem: p, phase } = vm;
  const wrong = new Set(vm.wrongChoices ?? []), dim = new Set(vm.dimmed ?? []);
  const answer = resultOf(p);
  const showCorrect = phase === 'correct' || vm.solved === true;
  const buttons = (p.choices ?? []).map(v => {
    const cls = ['choice'];
    const off = wrong.has(v) || dim.has(v);
    if (wrong.has(v)) cls.push('wrong');
    if (dim.has(v)) cls.push('dim');
    if (showCorrect && v === answer) cls.push('correct');
    return el('button', {
      type: 'button', class: cls.join(' '), 'data-role': 'choice', 'data-value': String(v),
      'aria-label': describe(v), disabled: off,
    }, renderBlocks(v));
  });
  host.replaceChildren(...buttons);
  // All three at one scale, as big as the widest one allows (styles.css .choice).
  host.style.setProperty('--span', String(Math.max(1, ...(p.choices ?? []).map(blocksSpan))));
}

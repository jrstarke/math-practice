import { maxAnswerLength } from '../core/levels';
import { el } from './dom';
import type { ProblemViewModel } from './problemView';

/**
 * The typed-answer boxes (at least BLANK_MIN_BOXES of them): a ghost row above the `data-role="answer"` row of `.cell`s,
 * as the blank shapes and the blocks-number form draw them. Typing and Pass's ghost digits work on these unchanged.
 * `dollars`: the digits are cents, so a `$` goes before the boxes and a point before the last two (the same in the ghost row, so
 * Pass's digits line up). Digits still fill from the right: typing 3, 4, 5 reads .03, .34, 3.45.
 */
export function answerBoxes(vm: ProblemViewModel, opts: { dollars?: boolean } = {}): { wrap: HTMLElement } {
  const { problem: p, entry, ghosts, phase } = vm;
  const cols = maxAnswerLength(p);
  const dollars = opts.dollars === true;
  const answerClasses = ['answer-row', 'blank-boxes'];
  if (dollars) answerClasses.push('dollars');
  if (entry.faded) answerClasses.push('faded');
  if (phase === 'correct') answerClasses.push('correct');
  if (entry.focus.kind === 'answer' && phase === 'answering') answerClasses.push('focused');
  const typed = entry.answer;
  const row = el('div', { 'data-role': 'answer', class: answerClasses.join(' '), style: `--cols: ${cols}; --dc: ${cols - 2}` });
  const ghostRow = el('div', { 'data-role': 'ghosts', class: `blank-boxes ghost-row${dollars ? ' dollars' : ''}`, style: `--cols: ${cols}; --dc: ${cols - 2}` });
  if (dollars) { row.append(el('span', { class: 'dollar-sign' }, '$')); ghostRow.append(el('span', { class: 'dollar-sign' }, '$')); }
  for (let c = cols - 1; c >= 0; c--) {
    if (dollars && c === 1) { row.append(el('span', { class: 'point' }, '.')); ghostRow.append(el('span', { class: 'point' }, '.')); }
    row.append(el('span', { class: 'cell', 'data-col': c }, c < typed.length ? typed[typed.length - 1 - c] : ''));
    ghostRow.append(c in ghosts
      ? el('span', { class: 'cell ghost', 'data-col': c, 'data-ghost': c }, String(ghosts[c]))
      : el('span', { class: 'cell', 'data-col': c }));
  }
  return { wrap: el('div', { class: 'answer-wrap blank-wrap' }, ghostRow, row) };
}

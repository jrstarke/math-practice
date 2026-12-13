import { maxAnswerLength } from '../core/levels';
import { el } from './dom';
import type { ProblemViewModel } from './problemView';

/**
 * The typed-answer boxes (at least BLANK_MIN_BOXES of them): a ghost row above the `data-role="answer"` row of `.cell`s,
 * as the blank shapes and the blocks-number form draw them. Typing and Pass's ghost digits work on these unchanged.
 */
export function answerBoxes(vm: ProblemViewModel): { wrap: HTMLElement } {
  const { problem: p, entry, ghosts, phase } = vm;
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
  return { wrap: el('div', { class: 'answer-wrap blank-wrap' }, ghostRow, row) };
}

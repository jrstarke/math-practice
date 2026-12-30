import { resultOf } from '../core/arith';
import { maxAnswerLength } from '../core/levels';
import { el } from './dom';
import type { ProblemViewModel } from './problemView';

/**
 * The answer boxes of a one-line problem: a ghost row over an answer row inside `.answer-wrap.blank-wrap`, `maxAnswerLength(p)`
 * cells wide, highest column on the left (digits fill from the right). Shared by the blank shapes and the missing-factor view.
 */
export function blankAnswerBoxes(vm: ProblemViewModel): { blank: HTMLElement; cols: number } {
  const { problem: p, entry, ghosts, highlight, phase } = vm;
  const cols = maxAnswerLength(p);

  // A row of `cols` cells, highest column on the left (the ones digit is column 0).
  const boxRow = (attrs: Record<string, string>, cell: (c: number) => HTMLElement) => {
    const r = el('div', { ...attrs, class: `blank-boxes ${attrs.class ?? ''}`.trim(), style: `--cols: ${cols}` });
    for (let c = cols - 1; c >= 0; c--) {
      const node = cell(c);
      node.classList.add('cell');
      node.dataset.col = String(c);
      if (highlight === c) node.classList.add('highlight');
      r.append(node);
    }
    return r;
  };

  const ghostRow = boxRow({ 'data-role': 'ghosts', class: 'ghost-row' },
    c => (c in ghosts ? el('span', { class: 'ghost', 'data-ghost': c }, String(ghosts[c])) : el('span')));

  const typed = entry.answer;
  const answerClasses = ['answer-row'];
  if (entry.faded) answerClasses.push('faded');
  if (phase === 'correct') answerClasses.push('correct');
  if (entry.focus.kind === 'answer' && phase === 'answering') answerClasses.push('focused');
  const answer = boxRow({ 'data-role': 'answer', class: answerClasses.join(' ') },
    c => el('span', {}, c < typed.length ? typed[typed.length - 1 - c] : ''));

  const blank = el('div', { class: 'answer-wrap blank-wrap' }, ghostRow, answer);
  return { blank, cols };
}

/**
 * Re-render a blank-shape problem: the whole sum on one line, with the blank as the answer boxes in place
 * (`6 + [ ] = 10`, `[ ] + 5 = 12`, `12 = 5 + [ ]`, `8 + 3 = [ ] + 5`). The boxes are the same `.cell`s, `data-role="answer"`
 * row and faded/correct/focused classes the other views use, so typing, shake and the ghost overlay work unchanged.
 * There are always at least BLANK_MIN_BOXES boxes (so a 10 fits, and the count doesn't give away the answer's length),
 * more if the answer is longer (maxAnswerLength); digits fill from the right.
 */
export function renderBlankProblem(container: HTMLElement, vm: ProblemViewModel): void {
  const { problem: p } = vm;
  const shape = p.shape ?? 'missing-b';
  const sign = p.op === '-' ? '−' : '+';

  const { blank, cols } = blankAnswerBoxes(vm);
  const num = (n: number) => el('span', { class: 'term' }, String(n));
  const op = () => el('span', { class: 'op', 'data-role': 'op' }, sign);
  const eq = () => el('span', { class: 'eq' }, '=');
  const r = resultOf(p);

  let parts: HTMLElement[];
  let chars: number; // digits and boxes on the line, for sizing
  switch (shape) {
    case 'missing-a':
      parts = [blank, op(), num(p.b), eq(), num(r)];
      chars = cols + String(p.b).length + String(r).length;
      break;
    case 'flipped':
      parts = [num(r), eq(), num(p.a), op(), blank];
      chars = cols + String(p.a).length + String(r).length;
      break;
    case 'balance': {
      const c = p.c ?? 0;
      parts = [num(p.a), op(), num(p.b), eq(), blank, el('span', { class: 'op' }, '+'), num(c)];
      chars = cols + String(p.a).length + String(p.b).length + String(c).length;
      break;
    }
    default: // missing-b
      parts = [num(p.a), op(), blank, eq(), num(r)];
      chars = cols + String(p.a).length + String(r).length;
  }
  // Roughly how many "em" of width the line needs: a digit or box about 0.85em, the signs 3 of them at ~1.5em with gaps.
  const units = (chars * 0.85 + (shape === 'balance' ? 3 : 2) * 1.5).toFixed(2);

  const attrs: Record<string, string> = {
    class: 'problem blank-problem', style: `--units: ${units}`,
    'data-shape': shape, 'data-a': String(p.a), 'data-b': String(p.b),
  };
  if (p.c !== undefined) attrs['data-c'] = String(p.c);
  container.replaceChildren(el('div', attrs, el('div', { class: 'blank-line' }, ...parts)));
}

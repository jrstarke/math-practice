import { maxAnswerLength } from '../core/levels';
import { el } from './dom';
import { answerBoxes } from './answerBoxes';
import { renderBlocks } from './pictureView';
import type { ProblemViewModel } from './problemView';

const PLACE_INDEX = { hundreds: 0, tens: 1, ones: 2 } as const;

/**
 * Roughly how many em wide a skip row is: a digit about 0.64em, an answer box 0.85em plus its margins (~0.1em), and the
 * four 0.5em gaps between slots. styles.css shrinks the row's font so this fits .problem-area (as --units does for blanks).
 */
export function rowUnits(row: readonly (number | null)[], boxes: number): number {
  return row.reduce<number>((sum, v) => sum + (v === null ? boxes * 0.95 : String(v).length * 0.64), 0) + (row.length - 1) * 0.5;
}

/**
 * Draw a number-sense problem's question. skip: a row of five slots, four numbers and the answer boxes in the blank;
 * blocks: a block group, "What number is this?" and `= [boxes]`; worth: "In 305, what is the 0 worth?" with the asked
 * digit marked (the three choices are renderChoices').
 */
export function renderSenseProblem(container: HTMLElement, vm: ProblemViewModel): void {
  const sense = vm.problem.sense!;
  const root = el('div', { class: 'problem sense-problem', 'data-kind': sense.kind, 'data-style': sense.style });

  if (sense.kind === 'skip') {
    const row = el('div', { class: 'sense-row' });
    root.style.setProperty('--units', rowUnits(sense.row ?? [], maxAnswerLength(vm.problem)).toFixed(2));
    for (const v of sense.row ?? []) {
      row.append(el('div', { class: 'sense-slot' }, v === null ? answerBoxes(vm).wrap : el('span', { class: 'sense-num' }, String(v))));
    }
    root.append(row);
  } else if (sense.style === 'blocks') {
    const n = sense.n ?? 0;
    root.append(el('div', { class: 'sense-line' },
      el('div', { class: 'group block-group', 'data-n': String(n) }, renderBlocks(n)),
      el('span', { class: 'sense-ask' }, 'What number is this?'),
      el('span', { class: 'block-tail' }, el('span', { class: 'eq' }, '='), answerBoxes(vm).wrap)));
  } else {
    const n = sense.n ?? 0;
    const place = sense.place ?? 'ones';
    const text = String(n);
    const asked = text.length - 3 + PLACE_INDEX[place];
    const number = el('span', { class: 'sense-number' });
    [...text].forEach((d, i) => number.append(el('span', { class: i === asked ? 'digit mark' : 'digit', 'data-place': ['hundreds', 'tens', 'ones'][i + 3 - text.length] }, d)));
    // "In 305," stays together (a wrapped line never starts with the comma); the question follows, on the next line if need be.
    const lead = el('span', { class: 'sense-lead' }, el('span', {}, 'In'), number, el('span', {}, ','));
    root.append(el('div', { class: 'sense-line sense-worth' }, lead, el('span', { class: 'sense-question' }, `what is the ${text[asked]} worth?`)));
  }
  container.replaceChildren(root);
}

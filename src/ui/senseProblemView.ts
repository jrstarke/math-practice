import { el } from './dom';
import { answerBoxes } from './answerBoxes';
import { renderBlocks } from './pictureView';
import type { ProblemViewModel } from './problemView';

const PLACE_INDEX = { hundreds: 0, tens: 1, ones: 2 } as const;

/**
 * Draw a number-sense problem's question. skip: a row of five slots, four numbers and the answer boxes in the blank;
 * blocks: a block group, "What number is this?" and `= [boxes]`; worth: "In 305, what is the tens worth?" with the asked
 * digit marked (the three choices are renderChoices').
 */
export function renderSenseProblem(container: HTMLElement, vm: ProblemViewModel): void {
  const sense = vm.problem.sense!;
  const root = el('div', { class: 'problem sense-problem', 'data-kind': sense.kind, 'data-style': sense.style });

  if (sense.kind === 'skip') {
    const row = el('div', { class: 'sense-row' });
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
    root.append(el('div', { class: 'sense-line sense-worth' }, el('span', {}, 'In'), number, el('span', {}, `, what is the ${place} worth?`)));
  }
  container.replaceChildren(root);
}

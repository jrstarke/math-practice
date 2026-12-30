// @vitest-environment jsdom
import { initialEntry } from '../core/entry';
import { maxAnswerLength } from '../core/levels';
import type { Problem } from '../core/types';
import { scratchColumns } from './problemView';
import { renderStackedDivision } from './stackedDivisionView';

const d = (a: number, b: number, level: number): Problem => ({ op: '÷', a, b, level });
function draw(problem: Problem, entry = initialEntry(), ghosts: Record<number, number> = {}) {
  const host = document.createElement('div');
  renderStackedDivision(host, { problem, entry, ghosts, highlight: null, phase: 'answering' });
  return host;
}
const answerCells = (host: HTMLElement) => [...host.querySelectorAll('[data-role="answer"] [data-col]')];

test('516 ÷ 3: an answer box over each digit, a remainder box over every digit but the first', () => {
  const host = draw(d(516, 3, 8));
  expect(answerCells(host).map(c => (c as HTMLElement).dataset.col)).toEqual(['2', '1', '0']);
  expect([...host.querySelectorAll<HTMLElement>('[data-scratch]')].map(b => b.dataset.scratch)).toEqual(['1', '0']);
  expect(host.querySelector('[data-role="top"]')!.textContent).toBe('516');
  expect(host.querySelector('[data-role="bottom"]')!.textContent).toBe('3');
  expect(host.querySelector('[data-role="op"]')!.textContent).toBe('÷');
  expect(scratchColumns(d(516, 3, 8))).toEqual([0, 1]);
});

test('the typed answer fills from the right, so 172 lines up and 69 leaves the box over the 3 empty', () => {
  expect(answerCells(draw(d(516, 3, 8), { ...initialEntry(), answer: '172' })).map(c => c.textContent)).toEqual(['1', '7', '2']);
  expect(answerCells(draw(d(345, 5, 8), { ...initialEntry(), answer: '69' })).map(c => c.textContent)).toEqual(['', '6', '9']);
});

test('72 ÷ 3 has two answer boxes and one remainder box; the count is maxAnswerLength', () => {
  const host = draw(d(72, 3, 7));
  expect(answerCells(host).length).toBe(2);
  expect(host.querySelectorAll('[data-scratch]').length).toBe(1);
  for (const p of [d(72, 3, 7), d(345, 5, 8), d(999, 2, 8)]) expect(answerCells(draw(p)).length).toBe(maxAnswerLength(p));
});

test('ghosts, a focused remainder box and its value show', () => {
  const host = draw(d(516, 3, 8), { ...initialEntry(), focus: { kind: 'scratch', column: 1 }, scratch: { 1: '2' } }, { 2: 1 });
  expect(host.querySelector('[data-ghost="2"]')!.textContent).toBe('1');
  const box = host.querySelector('[data-scratch="1"]')!;
  expect(box.textContent).toBe('2');
  expect(box.classList.contains('focused')).toBe(true);
});

test('the remainder boxes sit inside the bracket line in an overlay, not in the dividend row, and there is no scratch row', () => {
  const host = draw(d(516, 3, 8));
  const top = host.querySelector('[data-role="top"]')!;
  expect(top.querySelectorAll('.cell').length).toBe(3);
  expect(top.querySelector('[data-scratch]')).toBeNull();
  const layer = host.querySelector('.div-line .scratch-layer')!;
  expect([...layer.querySelectorAll<HTMLElement>('[data-scratch]')].map(b => b.dataset.scratch)).toEqual(['1', '0']);
  for (const b of layer.querySelectorAll('[data-scratch]')) expect(b.querySelector(':scope > .scratch-box')).not.toBeNull();
  expect(host.querySelector('.scratch-row')).toBeNull();
});

test('the answer row has no lead cell: its cells are the dividend digits, one per place', () => {
  const host = draw(d(516, 3, 8));
  expect(host.querySelectorAll('[data-role="answer"] .cell').length).toBe(3);
  expect(host.querySelectorAll('[data-role="ghosts"] .cell').length).toBe(3);
});

test('typing in a remainder box never changes what the dividend row reads', () => {
  const host = draw(d(516, 3, 8), { ...initialEntry(), scratch: { 1: '2', 0: '1' } });
  expect(host.querySelector('[data-role="top"]')!.textContent).toBe('516');
  expect(host.querySelector('[data-scratch="1"]')!.textContent).toBe('2');
  expect(host.querySelector('[data-scratch="0"]')!.textContent).toBe('1');
});

test('72 ÷ 3 has one remainder box, 345 ÷ 5 = 69 keeps two and leaves the first answer box empty', () => {
  expect([...draw(d(72, 3, 7)).querySelectorAll<HTMLElement>('[data-scratch]')].map(b => b.dataset.scratch)).toEqual(['0']);
  const host = draw(d(345, 5, 8), { ...initialEntry(), answer: '69' });
  expect(host.querySelectorAll('[data-scratch]').length).toBe(2);
  expect([...host.querySelectorAll('[data-role="answer"] [data-col]')].map(c => c.textContent)).toEqual(['', '6', '9']);
});

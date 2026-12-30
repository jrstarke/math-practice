// @vitest-environment jsdom
import { initialEntry } from '../core/entry';
import { maxAnswerLength } from '../core/levels';
import type { Problem } from '../core/types';
import { renderMissingFactor } from './missingFactorView';

const d = (a: number, b: number, level: number): Problem => ({ op: '÷', a, b, level, asFactor: true });
function draw(problem: Problem, entry = initialEntry(), ghosts: Record<number, number> = {}) {
  const host = document.createElement('div');
  renderMissingFactor(host, { problem, entry, ghosts, highlight: null, phase: 'answering' });
  return host;
}
const answerCells = (host: HTMLElement) => [...host.querySelectorAll<HTMLElement>('[data-role="answer"] [data-col]')];

test('516 ÷ 3 reads 3 × ▢▢▢ = 516, with the data-role contract of a division', () => {
  const host = draw(d(516, 3, 8));
  expect(host.querySelector('.blank-problem[data-view="missing-factor"]')).not.toBeNull();
  expect(host.querySelector('[data-role="bottom"]')!.textContent).toBe('3');
  expect(host.querySelector('[data-role="top"]')!.textContent).toBe('516');
  expect(host.querySelector('[data-role="op"]')!.textContent).toBe('÷');
  const line = host.querySelector('.blank-line')!;
  const visible = [...line.children].filter(c => !c.classList.contains('div-op-hidden')).map(c => c.className.split(' ')[0]);
  expect(visible).toEqual(['term', 'op', 'answer-wrap', 'eq', 'term']);
  expect(line.querySelector('.op')!.textContent).toBe('×');
  expect(line.querySelector('.eq')!.textContent).toBe('=');
});

test('it is not a blank shape: no data-shape, so nothing reads it as an addition blank', () => {
  const host = draw(d(516, 3, 8));
  expect(host.querySelector('[data-shape]')).toBeNull();
});

test('the answer boxes number maxAnswerLength and fill from the right', () => {
  expect(answerCells(draw(d(516, 3, 8))).map(c => c.dataset.col)).toEqual(['2', '1', '0']);
  expect(answerCells(draw(d(516, 3, 8), { ...initialEntry(), answer: '172' })).map(c => c.textContent)).toEqual(['1', '7', '2']);
  expect(answerCells(draw(d(72, 3, 7))).length).toBe(2);
  for (const p of [d(72, 3, 7), d(345, 5, 8), d(999, 2, 8)]) expect(answerCells(draw(p)).length).toBe(maxAnswerLength(p));
});

test('ghost digits show over their place', () => {
  const host = draw(d(516, 3, 8), initialEntry(), { 2: 1 });
  expect(host.querySelector('[data-ghost="2"]')!.textContent).toBe('1');
});

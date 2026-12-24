// @vitest-environment jsdom
import { initialEntry } from '../core/entry';
import type { Problem } from '../core/types';
import { answerBoxes } from './answerBoxes';

const dollarsCount = (level: 1 | 2 | 3): Problem => ({ op: '+', a: 0, b: 0, level: 0, money: { kind: 'dollars', mode: 'count', level, answer: 350, pile: [100, 100, 100, 25, 25] } });
const vm = (problem: Problem, typed: string, ghosts: Record<number, number> = {}) =>
  ({ problem, entry: { ...initialEntry(), answer: typed }, ghosts, highlight: null, phase: 'answering' as const });
const row = (host: HTMLElement) => host.querySelector('[data-role="answer"]')!;
const cells = (host: HTMLElement) => [...row(host).querySelectorAll('.cell')].map(c => c.textContent);
const kinds = (host: HTMLElement) => [...row(host).children].map(c => c.classList.contains('cell') ? 'cell' : c.classList.contains('point') ? 'point' : c.classList.contains('dollar-sign') ? 'sign' : '?');

test('dollars boxes: a $ before the boxes and the point before the last two (3 boxes at level 1)', () => {
  const host = answerBoxes(vm(dollarsCount(1), ''), { dollars: true }).wrap;
  expect(kinds(host)).toEqual(['sign', 'cell', 'point', 'cell', 'cell']);
  expect(row(host).querySelector('.dollar-sign')!.textContent).toBe('$');
  expect(row(host).querySelector('.point')!.textContent).toBe('.');
});

test('dollars boxes: 4 and 5 boxes at levels 2 and 3, the point always before the last two', () => {
  expect(kinds(answerBoxes(vm(dollarsCount(2), ''), { dollars: true }).wrap)).toEqual(['sign', 'cell', 'cell', 'point', 'cell', 'cell']);
  expect(kinds(answerBoxes(vm(dollarsCount(3), ''), { dollars: true }).wrap)).toEqual(['sign', 'cell', 'cell', 'cell', 'point', 'cell', 'cell']);
});

test('dollars boxes: digits fill from the right, so 3, 4, 5 reads .03, .34, 3.45', () => {
  const at = (typed: string) => cells(answerBoxes(vm(dollarsCount(1), typed), { dollars: true }).wrap);
  expect(at('')).toEqual(['', '', '']);
  expect(at('3')).toEqual(['', '', '3']);
  expect(at('34')).toEqual(['', '3', '4']);
  expect(at('345')).toEqual(['3', '4', '5']);
});

test('the ghost row has the same boxes, the sign and the point, so Pass digits line up', () => {
  const host = answerBoxes(vm(dollarsCount(1), '', { 0: 0, 1: 5, 2: 3 }), { dollars: true }).wrap;
  const ghosts = host.querySelector('[data-role="ghosts"]')!;
  expect([...ghosts.children].map(c => c.classList.contains('cell') ? 'cell' : c.classList.contains('point') ? 'point' : 'sign')).toEqual(['sign', 'cell', 'point', 'cell', 'cell']);
  expect([...ghosts.querySelectorAll('.cell')].map(c => c.textContent)).toEqual(['3', '5', '0']);
});

test('without the dollars option the boxes are exactly as before (no sign, no point)', () => {
  const host = answerBoxes(vm(dollarsCount(1), '34')).wrap;
  expect(host.querySelector('.dollar-sign')).toBeNull();
  expect(host.querySelector('.point')).toBeNull();
});

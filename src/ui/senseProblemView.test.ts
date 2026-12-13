// @vitest-environment jsdom
import { initialEntry } from '../core/entry';
import type { DigitPlace, Problem, Sense } from '../core/types';
import { renderChoices } from './blockProblemView';
import { renderSenseProblem, rowUnits } from './senseProblemView';
import type { Phase, ProblemViewModel } from './problemView';

const prob = (sense: Sense, over: Partial<Problem> = {}): Problem => ({ op: '+', a: 0, b: 0, level: 0, sense, ...over });
const vm = (problem: Problem, over: Partial<ProblemViewModel> = {}, phase: Phase = 'answering'): ProblemViewModel =>
  ({ problem, entry: initialEntry(), ghosts: {}, highlight: null, phase, ...over });
const q = (v: ProblemViewModel) => { const c = document.createElement('div'); renderSenseProblem(c, v); return c; };
const ch = (v: ProblemViewModel) => { const c = document.createElement('div'); renderChoices(c, v); return c; };
const count = (e: Element, sel: string) => e.querySelectorAll(sel).length;

const skip = (style: 'next' | 'gap', row: (number | null)[], answer: number) =>
  prob({ kind: 'skip', style, stage: 1, answer, row, step: 5, dir: 1 });
const worth = (n: number, place: DigitPlace, answer: number, choices: number[]) =>
  prob({ kind: 'place', style: 'worth', stage: 3, answer, n, place }, { choices });

test('skip next: four numbers, the blank is the last slot', () => {
  const c = q(vm(skip('next', [5, 10, 15, 20, null], 25)));
  const root = c.querySelector<HTMLElement>('.problem.sense-problem')!;
  expect([root.dataset.kind, root.dataset.style]).toEqual(['skip', 'next']);
  const slots = c.querySelectorAll('.sense-slot');
  expect(slots.length).toBe(5);
  expect([...c.querySelectorAll('.sense-num')].map(n => n.textContent)).toEqual(['5', '10', '15', '20']);
  expect(count(slots[4], '[data-role="answer"]')).toBe(1);
  expect(count(c, '[data-role="answer"]')).toBe(1);
});

test('skip gap: the blank is in the right slot', () => {
  const c = q(vm(skip('gap', [5, null, 15, 20, 25], 10)));
  const slots = c.querySelectorAll('.sense-slot');
  expect(count(slots[1], '[data-role="answer"]')).toBe(1);
  expect(count(slots[0], '.sense-num')).toBe(1);
  expect(count(c, '.sense-num')).toBe(4);
});

test('skip: typed digits fill the boxes and ghosts show', () => {
  const v = vm(skip('next', [5, 10, 15, 20, null], 25), { entry: { ...initialEntry(), answer: '2' }, ghosts: { 0: 5 } });
  const c = q(v);
  expect([...c.querySelectorAll('[data-role="answer"] .cell')].map(x => x.textContent).join('')).toBe('2');
  expect(c.querySelector('[data-ghost="0"]')!.textContent).toBe('5');
});

test('blocks: 47 draws 4 rods and 7 squares, the question and boxes', () => {
  const c = q(vm(prob({ kind: 'place', style: 'blocks', stage: 1, answer: 47, n: 47 })));
  const g = c.querySelector('.block-group')!;
  expect([count(g, '.tens .rod'), count(g, '.ones .square')]).toEqual([4, 7]);
  expect(c.textContent).toContain('What number is this?');
  expect(c.textContent).toContain('=');
  expect(count(c, '[data-role="answer"]')).toBe(1);
});

test('worth: 305 tens marks only the 0', () => {
  const c = q(vm(worth(305, 'tens', 0, [0, 3, 30])));
  const digits = [...c.querySelectorAll('.sense-number .digit')];
  expect(digits.map(d => d.textContent)).toEqual(['3', '0', '5']);
  expect(digits.map(d => (d as HTMLElement).dataset.place)).toEqual(['hundreds', 'tens', 'ones']);
  expect(c.querySelectorAll('.mark').length).toBe(1);
  expect(c.querySelector('.mark')!.textContent).toBe('0');
  expect(c.textContent).toContain('what is the 0 worth?');
  expect(c.textContent).not.toContain('tens worth');
});

test('worth: two digits mark the right place', () => {
  const c = q(vm(worth(47, 'ones', 7, [7, 4, 40])));
  expect(c.querySelector('.mark')!.textContent).toBe('7');
  expect((c.querySelector('.mark') as HTMLElement).dataset.place).toBe('ones');
});

test('choices for worth: number buttons, wrong disabled, dim faded, correct marked', () => {
  const p = worth(305, 'tens', 0, [0, 3, 30]);
  const c = ch(vm(p, { wrongChoices: [3], dimmed: [30] }, 'correct'));
  const b = [...c.querySelectorAll<HTMLButtonElement>('button.choice.number')];
  expect(b.map(x => x.dataset.value)).toEqual(['0', '3', '30']);
  expect(b.map(x => x.textContent)).toEqual(['0', '3', '30']);
  expect(b.map(x => x.getAttribute('aria-label'))).toEqual(['0', '3', '30']);
  expect(b.map(x => x.className.split(' ').filter(k => ['wrong', 'dim', 'correct'].includes(k)))).toEqual([['correct'], ['wrong'], ['dim']]);
  expect(b.map(x => x.disabled)).toEqual([false, true, true]);
  expect(c.style.getPropertyValue('--span')).toBe('');
});

test('choices for worth: no correct mark while answering', () => {
  const c = ch(vm(worth(305, 'tens', 0, [0, 3, 30])));
  expect(count(c, '.correct')).toBe(0);
});

describe('rowUnits', () => {
  test('four-digit row with 4 boxes is about 13.48', () => expect(rowUnits([960, 970, 980, 990, null], 4)).toBeCloseTo(13.48, 1));
  test('more boxes give a larger value', () =>
    expect(rowUnits([960, 970, 980, 990, null], 4)).toBeGreaterThan(rowUnits([960, 970, 980, 990, null], 3)));
  test('value grows with digit count', () =>
    expect(rowUnits([100, 200, 300, 400, null], 2)).toBeGreaterThan(rowUnits([10, 20, 30, 40, null], 2)));
  test('a short row is less than the four-digit row', () =>
    expect(rowUnits([5, 10, 15, 20, null], 2)).toBeLessThan(rowUnits([960, 970, 980, 990, null], 4)));
});

// @vitest-environment jsdom
import { maxAnswerLength } from '../core/levels';
import { initialEntry } from '../core/entry';
import type { Form, Problem } from '../core/types';
import { blocksSpan, renderBlockProblem, renderChoices } from './blockProblemView';
import { renderBlocks } from './pictureView';
import type { Phase, ProblemViewModel } from './problemView';

const prob = (form: Form, over: Partial<Problem> = {}): Problem => ({
  op: '+', a: 23, b: 15, level: 3, stage: 2, form,
  ...(form === 'blocks-number' ? {} : { choices: [38, 43, 83] }), ...over,
});
const vm = (problem: Problem, over: Partial<ProblemViewModel> = {}, phase: Phase = 'answering'): ProblemViewModel =>
  ({ problem, entry: initialEntry(), ghosts: {}, highlight: null, phase, ...over });
const q = (v: ProblemViewModel) => { const c = document.createElement('div'); renderBlockProblem(c, v); return c; };
const ch = (v: ProblemViewModel) => { const c = document.createElement('div'); renderChoices(c, v); return c; };
const count = (e: Element, sel: string) => e.querySelectorAll(sel).length;

test('blocks-number: two groups, op, = and answer boxes', () => {
  const c = q(vm(prob('blocks-number')));
  const root = c.querySelector<HTMLElement>('.problem.block-problem')!;
  expect([root.dataset.form, root.dataset.a, root.dataset.b]).toEqual(['blocks-number', '23', '15']);
  const groups = c.querySelectorAll('.block-group');
  expect(groups.length).toBe(2);
  expect([count(groups[0], '.rod'), count(groups[0], '.square')]).toEqual([2, 3]);
  expect([count(groups[1], '.rod'), count(groups[1], '.square')]).toEqual([1, 5]);
  expect(c.querySelector('[data-role="op"]')!.textContent).toBe('+');
  expect(c.textContent).toContain('=');
  expect(count(c, '[data-role="answer"] .cell')).toBe(maxAnswerLength(prob('blocks-number')));
});

test('blocks-number answer row shows typed digits and state classes', () => {
  const c = q(vm(prob('blocks-number'), { entry: { ...initialEntry(), answer: '8', faded: true } }, 'correct'));
  const row = c.querySelector('[data-role="answer"]')!;
  expect([...row.querySelectorAll('.cell')].map(x => x.textContent)).toEqual([...Array(maxAnswerLength(prob('blocks-number')) - 1).fill(''), '8']);
  expect(row.classList.contains('faded')).toBe(true);
  expect(row.classList.contains('correct')).toBe(true);
});

test('subtraction uses the minus sign', () => {
  const c = q(vm(prob('blocks-blocks', { op: '-', a: 48, b: 15 })));
  expect(c.querySelector('[data-role="op"]')!.textContent).toBe('−');
});

test('blocks-blocks: two groups, no answer boxes, three choices', () => {
  const v = vm(prob('blocks-blocks'));
  const c = q(v);
  expect(count(c, '.block-group')).toBe(2);
  expect(count(c, '[data-role="answer"]')).toBe(0);
  expect([...ch(v).querySelectorAll('button.choice')].map(b => (b as HTMLElement).dataset.value)).toEqual(['38', '43', '83']);
});

test('number-blocks: text sum, no groups', () => {
  const c = q(vm(prob('number-blocks')));
  expect(count(c, '.block-group')).toBe(0);
  expect(c.textContent!.replace(/\s/g, '')).toBe('23+15=?');
});

test('choices draw their blocks and describe them', () => {
  const c = ch(vm(prob('number-blocks')));
  const first = c.querySelector('button.choice')!;
  expect(first.getAttribute('aria-label')).toBe('3 tens and 8 ones');
  expect([count(first, '.rod'), count(first, '.square')]).toEqual([3, 8]);
  expect(c.querySelectorAll('button')[2].getAttribute('aria-label')).toBe('8 tens and 3 ones');
  expect(ch(vm(prob('number-blocks', { choices: [41, 31, 11] }))).querySelector('button')!.getAttribute('aria-label')).toBe('4 tens and 1 one');
});

test('wrong and dimmed choices are disabled with their class', () => {
  const c = ch(vm(prob('blocks-blocks'), { wrongChoices: [43], dimmed: [83] }));
  const b = (v: number) => c.querySelector<HTMLButtonElement>(`[data-value="${v}"]`)!;
  expect(b(43).disabled && b(43).classList.contains('wrong')).toBe(true);
  expect(b(83).disabled && b(83).classList.contains('dim')).toBe(true);
  expect(b(38).disabled).toBe(false);
  expect(count(c, '.correct')).toBe(0);
});

test('solved marks only the correct choice; so does phase correct', () => {
  for (const v of [vm(prob('blocks-blocks'), { solved: true }), vm(prob('blocks-blocks'), {}, 'correct')]) {
    const c = ch(v);
    expect([...c.querySelectorAll('.correct')].map(x => (x as HTMLElement).dataset.value)).toEqual(['38']);
  }
});

test('renderBlocks: 0 is empty but valid, 99 has 9 rods and 9 squares', () => {
  const z = renderBlocks(0);
  expect(z).toBeInstanceOf(HTMLElement);
  expect(count(z, '.block')).toBe(0);
  const n = renderBlocks(99);
  expect([count(n, '.rod'), count(n, '.square')]).toEqual([9, 9]);
});

test('blocks-number: at least two boxes, more for a longer answer', () => {
  expect(count(q(vm(prob('blocks-number'))), '[data-role="answer"] .cell')).toBe(2);
  expect(count(q(vm(prob('blocks-number', { a: 3, b: 4 }))), '[data-role="answer"] .cell')).toBe(2);
});

test('blocks-number: ghost digits show in a ghost row over the boxes', () => {
  const c = q(vm(prob('blocks-number'), { ghosts: { 0: 8, 1: 3 } }));
  const ghosts = [...c.querySelectorAll<HTMLElement>('[data-role="ghosts"] [data-ghost]')];
  expect(ghosts.map(g => [g.dataset.ghost, g.textContent])).toEqual([['1', '3'], ['0', '8']]);
  expect(count(c, '[data-role="ghosts"] .cell')).toBe(2);
});

test('the choices row carries the widest picture span, so all three draw at one scale that fits', () => {
  const c = ch(vm(prob('blocks-blocks')));
  // 83: 8 rods (8 * 1.15 - 0.15) + 0.7 + the 4.6-unit ones column.
  expect(Number(c.style.getPropertyValue('--span'))).toBeCloseTo(8 * 1.15 - 0.15 + 0.7 + 4.6);
});

test('blocksSpan: ones only, tens only, both', () => {
  expect(blocksSpan(7)).toBeCloseTo(4.6);
  expect(blocksSpan(30)).toBeCloseTo(3.3);
  expect(blocksSpan(99)).toBeCloseTo(9 * 1.15 - 0.15 + 0.7 + 4.6);
});

test('the question root names its op', () => {
  expect(q(vm(prob('number-blocks', { op: '-', a: 38, b: 15 }))).querySelector<HTMLElement>('.block-problem')!.dataset.op).toBe('-');
});

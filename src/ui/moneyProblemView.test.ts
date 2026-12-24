// @vitest-environment jsdom
import { initialEntry } from '../core/entry';
import type { Problem } from '../core/types';
import { renderMoneyProblem, renderTray } from './moneyProblemView';

const vm = (problem: Problem, table: number[] = []) => ({ problem, entry: initialEntry(), ghosts: {}, highlight: null, phase: 'answering' as const, table });
const count: Problem = { op: '+', a: 0, b: 0, level: 0, money: { mode: 'count', level: 3, answer: 41, pile: [1, 25, 10, 5] } };
const build: Problem = { op: '+', a: 0, b: 0, level: 0, money: { mode: 'build', level: 2, answer: 37 } };

test('a count pile draws one coin per entry, in the pile order, with the answer boxes', () => {
  const host = document.createElement('div');
  renderMoneyProblem(host, vm(count));
  expect([...host.querySelectorAll<HTMLElement>('.coin')].map(c => Number(c.dataset.value))).toEqual([1, 25, 10, 5]);
  expect(host.querySelector('[data-role="answer"]')).not.toBeNull();
  expect(host.textContent).toContain('How much money?');
});

test('a build table draws the coins she put down and asks for the amount', () => {
  const host = document.createElement('div');
  renderMoneyProblem(host, vm(build, [25, 10]));
  expect(host.textContent).toContain('Make 37¢');
  expect([...host.querySelectorAll<HTMLElement>('[data-role="table-coin"]')].map(c => [c.dataset.index, c.dataset.value])).toEqual([['0', '25'], ['1', '10']]);
  expect(host.querySelector('.money-problem')!.getAttribute('data-answer')).toBe('37');
});

test('renderTray draws the level coins', () => {
  const host = document.createElement('div');
  renderTray(host, 1);
  expect([...host.querySelectorAll<HTMLElement>('[data-role="tray-coin"]')].map(c => c.dataset.value)).toEqual(['1', '5', '10']);
  renderTray(host, 3);
  expect(host.querySelectorAll('[data-role="tray-coin"]')).toHaveLength(4);
});

test('renderTray with a purse shows a stack count on each coin and dims the empty ones', () => {
  const host = document.createElement('div');
  renderTray(host, 4, { 25: 0, 10: 3, 5: 1, 1: 2 });
  const coins = [...host.querySelectorAll<HTMLElement>('[data-role="tray-coin"]')];
  expect(coins.map(c => c.dataset.value)).toEqual(['1', '5', '10', '25']);
  expect(coins.map(c => c.querySelector('[data-role="stack"]')!.textContent)).toEqual(['×2', '×1', '×3', '×0']);
  expect(coins.map(c => c.classList.contains('empty'))).toEqual([false, false, false, true]);
  expect(coins.map(c => c.getAttribute('aria-disabled'))).toEqual([null, null, null, 'true']);
  expect(coins[3].getAttribute('aria-label')).toBe('quarter, 25 cents, 0 left');
});

test('renderTray without a purse has no stack counts', () => {
  const host = document.createElement('div');
  renderTray(host, 3);
  expect(host.querySelector('[data-role="stack"]')).toBeNull();
});

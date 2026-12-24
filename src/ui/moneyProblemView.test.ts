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

// ---- Dollars ----
const dollarsBuild: Problem = { op: '+', a: 0, b: 0, level: 0, money: { kind: 'dollars', mode: 'build', level: 2, answer: 345 } };
const rowValues = (row: Element) => [...row.querySelectorAll<HTMLElement>('[data-role="tray-coin"]')].map(c => Number(c.dataset.value));

test('a dollars tray is one row at level 1, coins and bills in two rows from level 2', () => {
  const host = document.createElement('div');
  renderTray(host, 1, undefined, 'dollars');
  expect([...host.querySelectorAll('.tray-row')].map(rowValues)).toEqual([[5, 10, 25, 100, 200]]);
  renderTray(host, 2, undefined, 'dollars');
  expect([...host.querySelectorAll('.tray-row')].map(rowValues)).toEqual([[5, 10, 25, 100, 200], [500, 1000, 2000]]);
  renderTray(host, 3, undefined, 'dollars');
  expect(host.querySelectorAll('[data-role="tray-coin"]')).toHaveLength(10);
  expect(rowValues(host.querySelectorAll('.tray-row')[1])).toEqual([500, 1000, 2000, 5000, 10000]);
});

test('dollars pieces: faces, bills as rectangles, accessible names; the coin tray is unchanged', () => {
  const host = document.createElement('div');
  renderTray(host, 3, undefined, 'dollars');
  const piece = (v: number) => host.querySelector<HTMLElement>(`[data-role="tray-coin"][data-value="${v}"]`)!;
  expect(piece(5).textContent).toBe('5¢');
  expect(piece(100).textContent).toBe('$1');
  expect(piece(200).textContent).toBe('$2');
  expect(piece(2000).textContent).toBe('$20');
  expect(piece(100).getAttribute('aria-label')).toBe('loonie, $1.00');
  expect(piece(2000).getAttribute('aria-label')).toBe('$20 bill, $20');
  expect(piece(2000).classList.contains('bill')).toBe(true);
  expect(piece(100).classList.contains('bill')).toBe(false);
  renderTray(host, 3);
  expect(host.querySelector('.tray-row')).toBeNull();
  expect(host.querySelector('[data-role="tray-coin"][data-value="1"]')!.getAttribute('aria-label')).toBe('penny, 1 cents');
});

test('a dollars build asks for the amount in dollars and draws bills on the table', () => {
  const host = document.createElement('div');
  renderMoneyProblem(host, vm(dollarsBuild, [2000, 100, 25]));
  expect(host.textContent).toContain('Make $3.45');
  const root = host.querySelector('.money-problem')!;
  expect(root.getAttribute('data-kind')).toBe('dollars');
  expect(root.getAttribute('data-answer')).toBe('345');
  expect([...host.querySelectorAll<HTMLElement>('[data-role="table-coin"]')].map(c => [c.dataset.index, c.dataset.value])).toEqual([['0', '2000'], ['1', '100'], ['2', '25']]);
  expect(host.querySelector('[data-role="table-coin"][data-value="2000"]')!.classList.contains('bill')).toBe(true);
});

test('a coin problem has no data-kind', () => {
  const host = document.createElement('div');
  renderMoneyProblem(host, vm(build));
  expect(host.querySelector('.money-problem')!.hasAttribute('data-kind')).toBe(false);
});

test('a dollars count draws the pile (bills as rectangles) and the dollars boxes', () => {
  const host = document.createElement('div');
  const p: Problem = { op: '+', a: 0, b: 0, level: 0, money: { kind: 'dollars', mode: 'count', level: 2, answer: 3025, pile: [2000, 1000, 25] } };
  renderMoneyProblem(host, { ...vm(p), ghosts: { 0: 5, 1: 2, 2: 0, 3: 3 } });
  expect(host.querySelectorAll('.coin-pile .bill')).toHaveLength(2);
  expect(host.querySelector('[data-role="answer"] .point')).not.toBeNull();
  expect(host.querySelector('[data-role="answer"] .dollar-sign')).not.toBeNull();
  expect([...host.querySelectorAll('[data-role="answer"] .cell')]).toHaveLength(4);
  expect([...host.querySelectorAll('[data-role="ghosts"] .cell')].map(c => c.textContent)).toEqual(['3', '0', '2', '5']);
});

test('a coin count draws no sign or point', () => {
  const host = document.createElement('div');
  renderMoneyProblem(host, vm(count));
  expect(host.querySelector('.point')).toBeNull();
});

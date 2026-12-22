import { coinsFor } from '../core/money';
import { el } from './dom';
import { answerBoxes } from './answerBoxes';
import type { ProblemViewModel } from './problemView';

const NAMES: Record<number, string> = { 1: 'penny', 5: 'nickel', 10: 'dime', 25: 'quarter' };

/** A flat drawn coin: the value on its face, sized and coloured like the real one (penny copper, the rest silver). */
function coin(value: number, tag: 'span' | 'button', attrs: Record<string, string | number> = {}): HTMLElement {
  const base = { class: `coin coin-${value}`, 'data-value': value, 'aria-label': `${NAMES[value]}, ${value} cents`, ...attrs };
  return tag === 'button' ? el('button', { type: 'button', ...base }, `${value}¢`) : el('span', base, `${value}¢`);
}

/**
 * Draw a coin problem's question. build: "Make 37¢" and the table, each coin on it a button that takes it back (the
 * running total is never shown); count: the pile, "How much money?" and `= [boxes]` (the pad answers it).
 */
export function renderMoneyProblem(container: HTMLElement, vm: ProblemViewModel): void {
  const m = vm.problem.money!;
  const root = el('div', { class: 'problem money-problem', 'data-mode': m.mode, 'data-level': m.level, 'data-answer': m.answer });
  if (m.mode === 'build') {
    const table = el('div', { class: 'coin-table', 'data-role': 'table' });
    (vm.table ?? []).forEach((v, i) => table.append(coin(v, 'button', { 'data-role': 'table-coin', 'data-index': i })));
    root.append(el('div', { class: 'money-ask' }, `Make ${m.answer}¢`), table);
  } else {
    const pile = el('div', { class: 'coin-pile' });
    for (const v of m.pile ?? []) pile.append(coin(v, 'span'));
    root.append(pile, el('div', { class: 'money-ask' }, 'How much money?'),
      el('div', { class: 'money-tail' }, el('span', { class: 'eq' }, '='), answerBoxes(vm).wrap));
  }
  container.replaceChildren(root);
}

/** Fill the tray: one coin button per coin of the level; a tap puts one more on the table. */
export function renderTray(host: HTMLElement, level: number): void {
  host.replaceChildren(...coinsFor(level).map(v => coin(v, 'button', { 'data-role': 'tray-coin' })));
}

import { formatCents, pieceName, pieceText, piecesFor } from '../core/dollars';
import { coinsFor } from '../core/money';
import type { Purse } from '../core/types';
import { el } from './dom';
import { answerBoxes } from './answerBoxes';
import type { ProblemViewModel } from './problemView';

const NAMES: Record<number, string> = { 1: 'penny', 5: 'nickel', 10: 'dime', 25: 'quarter' };

/**
 * A flat drawn piece: the value on its face, sized and coloured like the real one (penny copper, the rest silver). Coin
 * problems keep their cents labels; in dollars problems the loonie and toonie are round coins faced $1 and $2, and bills
 * (from $5) are rectangles tinted like the real ones, faced $5 ... $100.
 */
function coin(value: number, tag: 'span' | 'button', attrs: Record<string, string | number> = {}, dollars = false): HTMLElement {
  const bill = dollars && value >= 500;
  const face = !dollars || value < 100 ? `${value}¢` : `$${value / 100}`;
  const label = dollars ? `${pieceName(value)}, ${pieceText(value)}` : `${NAMES[value]}, ${value} cents`;
  const base = { class: bill ? `bill bill-${value}` : `coin coin-${value}`, 'data-value': value, 'aria-label': label, ...attrs };
  return tag === 'button' ? el('button', { type: 'button', ...base }, face) : el('span', base, face);
}

/**
 * Draw a coin problem's question. build: "Make 37¢" ("Make $3.45" for dollars) and the table, each piece on it a button
 * that takes it back (the running total is never shown); count: the pile, "How much money?" and `= [boxes]` (the pad answers it).
 */
export function renderMoneyProblem(container: HTMLElement, vm: ProblemViewModel): void {
  const m = vm.problem.money!;
  const dollars = m.kind === 'dollars';
  const root = el('div', { class: 'problem money-problem', 'data-mode': m.mode, 'data-level': m.level, 'data-answer': m.answer });
  if (dollars) root.setAttribute('data-kind', 'dollars');
  if (m.mode === 'build') {
    const table = el('div', { class: 'coin-table', 'data-role': 'table' });
    (vm.table ?? []).forEach((v, i) => table.append(coin(v, 'button', { 'data-role': 'table-coin', 'data-index': i }, dollars)));
    root.append(el('div', { class: 'money-ask' }, dollars ? `Make ${formatCents(m.answer)}` : `Make ${m.answer}¢`), table);
  } else {
    const pile = el('div', { class: 'coin-pile' });
    for (const v of m.pile ?? []) pile.append(coin(v, 'span', {}, dollars));
    root.append(pile, el('div', { class: 'money-ask' }, 'How much money?'),
      el('div', { class: 'money-tail' }, el('span', { class: 'eq' }, '='), answerBoxes(vm, { dollars }).wrap));
  }
  container.replaceChildren(root);
}

/**
 * Fill the tray: one button per piece of the level; a tap puts one more on the table. With a purse (coins level 4) each coin
 * shows how many are left; a stack at 0 stays, dimmed, and the app ignores a tap on it. Dollars trays are rows: the coins,
 * then (from dollars level 2) the bills.
 */
export function renderTray(host: HTMLElement, level: number, left?: Purse, kind?: 'dollars'): void {
  if (kind === 'dollars') {
    const make = (v: number) => coin(v, 'button', { 'data-role': 'tray-coin' }, true);
    const pieces = piecesFor(level);
    const rows = [pieces.filter(v => v < 500), pieces.filter(v => v >= 500)].filter(r => r.length > 0);
    host.replaceChildren(...rows.map(r => el('div', { class: 'tray-row' }, ...r.map(make))));
    return;
  }
  host.replaceChildren(...coinsFor(level).map(v => {
    const b = coin(v, 'button', { 'data-role': 'tray-coin' });
    if (left) {
      const n = Math.max(0, left[v as 1 | 5 | 10 | 25]);
      b.setAttribute('aria-label', `${NAMES[v]}, ${v} cents, ${n} left`);
      b.append(el('span', { class: 'stack', 'data-role': 'stack' }, `×${n}`));
      if (n === 0) { b.classList.add('empty'); b.setAttribute('aria-disabled', 'true'); }
    }
    return b;
  }));
}

import { digitsOf } from '../arith';
import { coinsFor, passCoins } from '../money';
import { coinToTry } from '../purse';
import type { Problem } from '../types';
import type { Step } from './types';

const step = (text: string, extra: Partial<Step> = {}): Step =>
  ({ column: null, text, scratch: {}, ghosts: [], ...extra });

const NAMES: Record<number, string> = { 1: 'penny', 5: 'nickel', 10: 'dime', 25: 'quarter' };
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

/**
 * Hints for a coin problem. Hints stop short of the answer; only Pass shows it. `table` is the coins she has put down
 * (build only): the hints speak to what is there now, so the app asks again each time she presses Hint.
 */
export function solveMoney(p: Problem, table: readonly number[] = []): Step[] {
  const m = p.money!;
  if (m.mode === 'count') {
    const pile = [...(m.pile ?? [])].sort((x, y) => y - x);
    const running: number[] = [];
    pile.slice(0, -1).reduce((acc, c) => { running.push(acc + c); return acc + c; }, 0);
    return [
      step(`Start with the biggest coin: ${pile[0]}¢.`),
      step(`${running.join(', ')} ... what comes next?`),
      step(`The answer is ${m.answer}¢.`, { ghosts: digitsOf(m.answer).map((digit, column) => ({ column, digit })), passOnly: true }),
    ];
  }
  const have = sum(table);
  const left = m.answer - have;
  const first = have < m.answer ? 'Not enough yet.' : have > m.answer ? 'Too much. Take a coin off.' : `Your coins make exactly ${m.answer}¢. Press Check!`;
  let second: string;
  if (have > m.answer) second = 'Try taking off the biggest coin.';
  else if (have === m.answer) second = 'Press Check when you are ready.';
  else if (m.purse) {
    const coin = coinToTry(m.purse, table, m.answer);
    second = coin === null ? "These coins can't make it with what you have. Take one off." : `Try adding a ${NAMES[coin]} (${coin}¢).`;
  } else {
    const coin = Math.max(...coinsFor(m.level).filter(c => c <= left));
    second = `Try adding a ${NAMES[coin]} (${coin}¢).`;
  }
  return [
    step(first),
    step(second),
    step(`One way: ${passCoins(m).map(c => `${c}¢`).join(' + ')} = ${m.answer}¢`, { passOnly: true, solved: true }),
  ];
}

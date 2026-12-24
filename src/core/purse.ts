import type { Purse } from './types';

/** Largest first, so a tie between ways goes to the one with more big coins. */
const ORDER = [25, 10, 5, 1] as const;
type Coin = (typeof ORDER)[number];

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const isCoin = (v: number): v is Coin => (ORDER as readonly number[]).includes(v);

/** The counts left after the table's coins come out of the purse (negative if the table holds a coin she lacks). */
export function purseLeft(purse: Purse, table: readonly number[]): Purse {
  const left: Purse = { ...purse };
  for (const v of table) if (isCoin(v)) left[v]--;
  return left;
}

/** The fewest coins from `left` that make `need`, largest first, or null. A triple loop (quarters, dimes, nickels); pennies fill the rest. */
function fewest(left: Purse, need: number): number[] | null {
  if (need < 0) return null;
  let best: number[] | null = null;
  for (let q = 0; q <= left[25] && q * 25 <= need; q++) {
    for (let d = 0; d <= left[10] && q * 25 + d * 10 <= need; d++) {
      for (let n = 0; n <= left[5] && q * 25 + d * 10 + n * 5 <= need; n++) {
        const p = need - q * 25 - d * 10 - n * 5;
        if (p > left[1]) continue;
        const count = q + d + n + p;
        // fewer coins wins; on a tie the way with more quarters, then dimes, then nickels (the loops visit those last-wins)
        if (best === null || count < best.length || (count === best.length && q * 1000 + d * 100 + n * 10 >= bestKey(best))) {
          best = [...Array(q).fill(25), ...Array(d).fill(10), ...Array(n).fill(5), ...Array(p).fill(1)];
        }
      }
    }
  }
  return best;
}

const bestKey = (way: number[]) => way.filter(c => c === 25).length * 1000 + way.filter(c => c === 10).length * 100 + way.filter(c => c === 5).length * 10;

/** True iff the table's coins come from the purse and the coins still left can make exactly what remains of `target`. */
export function canReach(purse: Purse, table: readonly number[], target: number): boolean {
  if (!table.every(isCoin)) return false;
  const left = purseLeft(purse, table);
  if (ORDER.some(c => left[c] < 0)) return false;
  return fewest(left, target - sum(table)) !== null;
}

/** A fewest-coins way to make `target` from the purse, largest coin first; null if the purse cannot. */
export function purseWay(purse: Purse, target: number): number[] | null {
  return fewest(purse, target);
}

/** The largest coin left that fits in what remains and after which the target is still reachable; null if none (stuck). */
export function coinToTry(purse: Purse, table: readonly number[], target: number): number | null {
  const left = purseLeft(purse, table);
  const remaining = target - sum(table);
  for (const c of ORDER) {
    if (left[c] > 0 && c <= remaining && canReach(purse, [...table, c], target)) return c;
  }
  return null;
}

/** Does the unlimited best way for `amount` (as many quarters as fit, then dimes, nickels, pennies) fit in the purse? */
export function greedyFits(purse: Purse, amount: number): boolean {
  let rest = amount;
  for (const c of ORDER) {
    const n = Math.floor(rest / c);
    if (n > purse[c]) return false;
    rest -= n * c;
  }
  return true;
}

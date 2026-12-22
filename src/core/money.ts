import { MONEY_MAX_STAGE, type OpState } from './adaptive';
import type { Rng } from './rng';
import { randInt } from './rng';
import type { MoneyMode, Problem } from './types';

export { MONEY_MAX_STAGE };

/** The coins, in cents: penny, nickel, dime, quarter. */
export const COINS = [1, 5, 10, 25] as const;

/** Time within which a first-try answer counts as "quick", per mode. */
export const MONEY_TARGET_MS: Record<MoneyMode, number> = { build: 15000, count: 10000 };

/** The share of all problems that are coins; a mastered ladder is drawn this fraction as often. */
export const MONEY_SHARE = 1 / 6;
export const MONEY_MASTERED_FACTOR = 0.25;
/** Of the coin problems, the share that are count-a-pile (the rest are build-an-amount). */
export const MONEY_COUNT_SHARE = 1 / 4;
/** The most coins the table holds. */
export const MONEY_TABLE_MAX = 20;

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

export function coinsFor(level: number): number[] {
  return level === 1 ? [1, 5, 10] : [1, 5, 10, 25];
}

export function rangeFor(level: number): [number, number] {
  return level === 1 ? [6, 30] : level === 2 ? [11, 50] : [26, 100];
}

const PILE_LENGTH: Record<number, [number, number]> = { 1: [3, 5], 2: [3, 6], 3: [4, 7] };

export function isBuildProblem(p: Problem): boolean {
  return p.money?.mode === 'build';
}

/** Largest-first coins that sum to `amount`, using only the level's coins. */
export function greedyCoins(amount: number, level: number): number[] {
  const out: number[] = [];
  let left = amount;
  for (const c of [...coinsFor(level)].sort((x, y) => y - x)) {
    while (left >= c) { out.push(c); left -= c; }
  }
  return out;
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * Build a coin problem. build: the amount is uniform over the level's range minus the coin values (one draw).
 * count: up to 50 tries of (a length, then that many coins) until the sum is in range; if none is, a greedy pile of a
 * drawn in-range amount (so it always ends). Levels 1-2 sort the pile largest first; level 3 shuffles it.
 */
export function makeMoneyProblem(mode: MoneyMode, level: number, rng: Rng): Problem {
  if (!Number.isInteger(level) || level < 1 || level > MONEY_MAX_STAGE) throw new Error(`No money problem for level ${level}`);
  const lv = level as 1 | 2 | 3;
  const [lo, hi] = rangeFor(level);
  const placeholder = { op: '+', a: 0, b: 0, level: 0 } as const;
  if (mode === 'build') {
    const options: number[] = [];
    for (let v = lo; v <= hi; v++) if (!(COINS as readonly number[]).includes(v)) options.push(v);
    const answer = options[Math.floor(rng() * options.length)];
    return { ...placeholder, money: { mode, level: lv, answer } };
  }
  const coins = coinsFor(level);
  const [minN, maxN] = PILE_LENGTH[level];
  let pile: number[] | null = null;
  for (let i = 0; i < 50 && pile === null; i++) {
    const n = randInt(rng, minN, maxN);
    const tryPile = Array.from({ length: n }, () => coins[Math.floor(rng() * coins.length)]);
    const total = tryPile.reduce((a, b) => a + b, 0);
    if (total >= lo && total <= hi) pile = tryPile;
  }
  if (pile === null) pile = greedyCoins(randInt(rng, lo, hi), level);
  pile = level < 3 ? pile.sort((x, y) => y - x) : shuffle(pile, rng);
  return { ...placeholder, money: { mode, level: lv, answer: pile.reduce((a, b) => a + b, 0), pile } };
}

/** True iff a coin problem satisfies the rules of its mode and level. Pure: knows nothing of sessions. */
export function moneyMatches(p: Problem): boolean {
  const m = p.money;
  if (m === undefined) return false;
  if (p.op !== '+' || p.a !== 0 || p.b !== 0 || p.level !== 0) return false;
  if (p.shape !== undefined || p.form !== undefined || p.c !== undefined || p.sense !== undefined || p.choices !== undefined) return false;
  if (m.level !== 1 && m.level !== 2 && m.level !== 3) return false;
  if (m.mode !== 'build' && m.mode !== 'count') return false;
  if (!isInt(m.answer)) return false;
  const [lo, hi] = rangeFor(m.level);
  if (m.answer < lo || m.answer > hi) return false;
  if (m.mode === 'build') return m.pile === undefined && !(COINS as readonly number[]).includes(m.answer);
  const pile = m.pile;
  if (!Array.isArray(pile)) return false;
  const [minN, maxN] = PILE_LENGTH[m.level];
  if (pile.length < minN || pile.length > maxN) return false;
  if (!pile.every(c => coinsFor(m.level).includes(c))) return false;
  return pile.reduce((a, b) => a + b, 0) === m.answer;
}

/** Identity for the repeat check: '' for a non-coin problem. */
export function moneyKey(p: Problem): string {
  const m = p.money;
  return m ? `money:${m.mode}:${m.answer}:${(m.pile ?? []).join(',')}` : '';
}

/** Mastered: at the top level, a full window of 5, mean >= 0.8. */
export function moneyMastered(s: OpState): boolean {
  if (s.level !== MONEY_MAX_STAGE || s.window.length !== 5) return false;
  return s.window.reduce((a, b) => a + b, 0) / 5 >= 0.8;
}

/** The draw probability of coin problems out of all problems. */
export function moneyShareOf(s: OpState, base: number): number {
  return base * (moneyMastered(s) ? MONEY_MASTERED_FACTOR : 1);
}

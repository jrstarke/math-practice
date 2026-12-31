import { MONEY_MAX_STAGE, type OpState } from './adaptive';
import { dollarsKey, dollarsMastered, dollarsMatches, dollarsWay } from './dollars';
import { canReach, greedyFits, purseWay } from './purse';
import type { Rng } from './rng';
import { randInt } from './rng';
import type { Money, MoneyMode, Problem, Purse } from './types';

export { MONEY_MAX_STAGE };

/** The coins, in cents: penny, nickel, dime, quarter. */
export const COINS = [1, 5, 10, 25] as const;

/** Time within which a first-try answer counts as "quick", per mode. */
export const MONEY_TARGET_MS: Record<MoneyMode, number> = { build: 15000, count: 10000 };
/** Level 4 (the purse) is a planning puzzle, so a quick first try gets longer. */
export const MONEY_PURSE_TARGET_MS = 25000;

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

const PILE_LENGTH: Record<number, [number, number]> = { 1: [3, 5], 2: [3, 6], 3: [4, 7], 4: [4, 7] };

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
  const lv = level as 1 | 2 | 3 | 4;
  const [lo, hi] = rangeFor(level);
  const placeholder = { op: '+', a: 0, b: 0, level: 0 } as const;
  if (mode === 'build') {
    if (level === 4) return makePurseProblem(rng);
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
  if (m.kind === 'dollars') return dollarsMatches(p);
  if (m.kind !== undefined) return false;
  if (p.op !== '+' || p.a !== 0 || p.b !== 0 || p.level !== 0) return false;
  if (p.shape !== undefined || p.form !== undefined || p.c !== undefined || p.sense !== undefined || p.choices !== undefined) return false;
  if (m.level !== 1 && m.level !== 2 && m.level !== 3 && m.level !== 4) return false;
  if (m.purse !== undefined && !(m.mode === 'build' && m.level === 4)) return false;
  if (m.mode !== 'build' && m.mode !== 'count') return false;
  if (!isInt(m.answer)) return false;
  const [lo, hi] = rangeFor(m.level);
  if (m.answer < lo || m.answer > hi) return false;
  if (m.mode === 'build') {
    if (m.pile !== undefined || (COINS as readonly number[]).includes(m.answer)) return false;
    return m.level !== 4 || purseOk(m);
  }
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
  if (m && m.kind === 'dollars') return dollarsKey(p);
  return m ? `money:${m.mode}:${m.answer}:${(m.pile ?? []).join(',')}${m.purse ? ':' + COINS.map(c => `${c}=${m.purse![c as 1 | 5 | 10 | 25]}`).join(',') : ''}` : '';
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

const FALLBACK_PURSE: Purse = { 25: 0, 10: 3, 5: 2, 1: 2 };

/**
 * A level-4 build problem. Up to 100 tries of: a purse (quarters 0-3, dimes 0-4, nickels 0-3, pennies 0-5, drawn in that
 * order), then how many of each she "will use" (0..count, same order); the amount is what she would use, so it is always
 * reachable. Accepted when it is 26-100, not a coin value, and the unlimited best way does NOT fit the purse (else the limit
 * never bites) and the purse is worth MORE than the amount, so at least one coin always stays spare (using every coin
 * is a sorting job, not a choice). If no try is accepted, a fixed purse and amount that satisfy every rule, so it always ends.
 */
function makePurseProblem(rng: Rng): Problem {
  const [lo, hi] = rangeFor(4);
  const make = (answer: number, purse: Purse): Problem => ({ op: '+', a: 0, b: 0, level: 0, money: { mode: 'build', level: 4, answer, purse } });
  for (let i = 0; i < 100; i++) {
    const purse: Purse = { 25: randInt(rng, 0, 3), 10: randInt(rng, 0, 4), 5: randInt(rng, 0, 3), 1: randInt(rng, 0, 5) };
    const use = { 25: randInt(rng, 0, purse[25]), 10: randInt(rng, 0, purse[10]), 5: randInt(rng, 0, purse[5]), 1: randInt(rng, 0, purse[1]) };
    const answer = 25 * use[25] + 10 * use[10] + 5 * use[5] + use[1];
    if (answer >= lo && answer <= hi && !(COINS as readonly number[]).includes(answer) && !greedyFits(purse, answer) && purseValue(purse) > answer) return make(answer, purse);
  }
  return make(37, FALLBACK_PURSE);
}

/** The rules for a level-4 build problem's purse: whole counts, at most the table's 20 coins, reachable, the limit bites, and a coin stays spare. */
const purseValue = (p: Purse) => COINS.reduce((t, c) => t + c * p[c as 1 | 5 | 10 | 25], 0);

function purseOk(m: Money): boolean {
  const purse = m.purse;
  if (purse === undefined || typeof purse !== 'object') return false;
  const counts = COINS.map(c => purse[c as 1 | 5 | 10 | 25]);
  if (!counts.every(n => isInt(n) && n >= 0)) return false;
  if (counts.reduce((a, b) => a + b, 0) > MONEY_TABLE_MAX) return false;
  return canReach(purse, [], m.answer) && !greedyFits(purse, m.answer) && purseValue(purse) > m.answer;
}

/** The coins Pass puts on the table: a fewest-coins way from the purse at level 4, else the greedy way. */
export function passCoins(m: Money): number[] {
  if (m.kind === 'dollars') return dollarsWay(m.answer, m.level);
  return m.purse ? purseWay(m.purse, m.answer)! : greedyCoins(m.answer, m.level);
}

/**
 * How likely a problem is money, and (given money) that it is dollars. Dollars off: today's share, never dollars (and the
 * caller draws nothing extra). On: each ladder weighs 1, or 0.25 once mastered; a problem is money with chance
 * base * (wc + wd) / 2, and a money problem is dollars with chance wd / (wc + wd).
 */
export function moneyChances(p: { money: OpState; dollars: OpState; dollarsOn: boolean }, base: number): { money: number; dollars: number } {
  if (!p.dollarsOn) return { money: moneyShareOf(p.money, base), dollars: 0 };
  const wc = moneyMastered(p.money) ? MONEY_MASTERED_FACTOR : 1;
  const wd = dollarsMastered(p.dollars) ? MONEY_MASTERED_FACTOR : 1;
  return { money: base * (wc + wd) / 2, dollars: wd / (wc + wd) };
}

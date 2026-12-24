import { DOLLARS_MAX_STAGE, type OpState } from './adaptive';
import type { Rng } from './rng';
import { randInt } from './rng';
import type { MoneyMode, Problem } from './types';

/** Time within which a first-try answer counts as "quick", per mode (bigger numbers than coins). */
export const DOLLARS_TARGET_MS: Record<MoneyMode, number> = { build: 20000, count: 15000 };

const COINS = [5, 10, 25, 100, 200];
const BILLS = [500, 1000, 2000, 5000, 10000];
const RANGES: [number, number][] = [[105, 500], [505, 5000], [2005, 10000]];
const PILE_LENGTH: [number, number][] = [[3, 6], [4, 7], [4, 7]];
const COLUMNS = [3, 4, 5];
/** A valid pile per level, for when 50 draws find none (so generation always ends). */
const FALLBACK_PILE = [[200, 100, 25, 10, 5], [2000, 1000, 500, 200, 25], [5000, 2000, 1000, 500, 100]];
const NAMES: Record<number, string> = { 5: 'nickel', 10: 'dime', 25: 'quarter', 100: 'loonie', 200: 'toonie' };

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

/** The tray for a dollars level, in cents, smallest first. */
export function piecesFor(level: number): number[] {
  return [...COINS, ...BILLS.slice(0, level === 1 ? 0 : level === 2 ? 3 : 5)];
}

/** The amounts (in cents, inclusive) of a dollars level. */
export function rangeOf(level: number): [number, number] {
  return RANGES[level - 1];
}

/** How many answer boxes a typed total has at this level (the digits of the most it can be, in cents). */
export function dollarsColumns(level: number): number {
  return COLUMNS[level - 1];
}

/** Cents as dollars: 345 -> "$3.45". */
export function formatCents(c: number): string {
  return `$${Math.floor(c / 100)}.${String(c % 100).padStart(2, '0')}`;
}

/** A piece's face: coins under a dollar in cents, the loonie and toonie as dollars, bills as whole dollars. */
export function pieceText(v: number): string {
  return v < 100 ? `${v}¢` : v < 500 ? formatCents(v) : `$${v / 100}`;
}

export function pieceName(v: number): string {
  return NAMES[v] ?? `$${v / 100} bill`;
}

/** Largest-first pieces from the level's tray that sum to `amount` (valid for any multiple of 5: the nickel is in every tray). */
export function dollarsWay(amount: number, level: number): number[] {
  const out: number[] = [];
  let left = amount;
  for (const v of [...piecesFor(level)].sort((x, y) => y - x)) {
    while (left >= v) { out.push(v); left -= v; }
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
 * Build a dollars problem. build: the amount is uniform over the multiples of 5 in the level's range that are not the value
 * of a piece in the tray (one draw). count: up to 50 tries of (a length, then that many pieces) until the total is in range,
 * else the level's fixed pile; the pile is shuffled.
 */
export function makeDollarsProblem(mode: MoneyMode, level: number, rng: Rng): Problem {
  if (!Number.isInteger(level) || level < 1 || level > DOLLARS_MAX_STAGE) throw new Error(`No dollars problem for level ${level}`);
  const lv = level as 1 | 2 | 3;
  const [lo, hi] = rangeOf(level);
  const placeholder = { op: '+', a: 0, b: 0, level: 0 } as const;
  const tray = piecesFor(level);
  if (mode === 'build') {
    const options: number[] = [];
    for (let c = lo; c <= hi; c += 5) if (!tray.includes(c)) options.push(c);
    const answer = options[Math.floor(rng() * options.length)];
    return { ...placeholder, money: { kind: 'dollars', mode, level: lv, answer } };
  }
  const [minN, maxN] = PILE_LENGTH[level - 1];
  let pile: number[] | null = null;
  for (let i = 0; i < 50 && pile === null; i++) {
    const n = randInt(rng, minN, maxN);
    const tryPile = Array.from({ length: n }, () => tray[Math.floor(rng() * tray.length)]);
    const total = tryPile.reduce((a, b) => a + b, 0);
    if (total >= lo && total <= hi) pile = tryPile;
  }
  pile = shuffle(pile ?? FALLBACK_PILE[level - 1], rng);
  return { ...placeholder, money: { kind: 'dollars', mode, level: lv, answer: pile.reduce((a, b) => a + b, 0), pile } };
}

/** True iff a dollars problem satisfies the rules of its mode and level. */
export function dollarsMatches(p: Problem): boolean {
  const m = p.money;
  if (m === undefined || m.kind !== 'dollars') return false;
  if (p.op !== '+' || p.a !== 0 || p.b !== 0 || p.level !== 0) return false;
  if (p.shape !== undefined || p.form !== undefined || p.c !== undefined || p.sense !== undefined || p.choices !== undefined) return false;
  if (m.level !== 1 && m.level !== 2 && m.level !== 3) return false;
  if (m.mode !== 'build' && m.mode !== 'count') return false;
  if (m.purse !== undefined) return false;
  if (!isInt(m.answer) || m.answer % 5 !== 0) return false;
  const [lo, hi] = rangeOf(m.level);
  if (m.answer < lo || m.answer > hi) return false;
  const tray = piecesFor(m.level);
  if (m.mode === 'build') return m.pile === undefined && !tray.includes(m.answer);
  const pile = m.pile;
  if (!Array.isArray(pile)) return false;
  const [minN, maxN] = PILE_LENGTH[m.level - 1];
  if (pile.length < minN || pile.length > maxN) return false;
  if (!pile.every(v => tray.includes(v))) return false;
  return pile.reduce((a, b) => a + b, 0) === m.answer;
}

/** Identity for the repeat check ('' for a non-dollars problem). */
export function dollarsKey(p: Problem): string {
  const m = p.money;
  return m && m.kind === 'dollars' ? `dollars:${m.mode}:${m.level}:${m.answer}:${(m.pile ?? []).join(',')}` : '';
}

/** Mastered: at the top level, a full window of 5, mean >= 0.8. */
export function dollarsMastered(s: OpState): boolean {
  if (s.level !== DOLLARS_MAX_STAGE || s.window.length !== 5) return false;
  return s.window.reduce((a, b) => a + b, 0) / 5 >= 0.8;
}

import {
  DOLLARS_TARGET_MS, dollarsColumns, dollarsKey, dollarsMastered, dollarsMatches, dollarsWay, formatCents, makeDollarsProblem,
  pieceName, pieceText, piecesFor, rangeOf,
} from './dollars';
import { initialOpState } from './adaptive';
import { mulberry32 } from './rng';
import type { MoneyMode, Problem } from './types';

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const LEVELS = [1, 2, 3];
const MODES: MoneyMode[] = ['build', 'count'];
const dp = (mode: MoneyMode, level: number, answer: number, pile?: number[]): Problem =>
  ({ op: '+', a: 0, b: 0, level: 0, money: { kind: 'dollars', mode, level: level as 1 | 2 | 3, answer, ...(pile ? { pile } : {}) } });

test('formatCents', () => {
  expect(formatCents(345)).toBe('$3.45');
  expect(formatCents(10000)).toBe('$100.00');
  expect(formatCents(105)).toBe('$1.05');
  expect(formatCents(500)).toBe('$5.00');
});

test('pieceText and pieceName', () => {
  expect([25, 100, 200, 500, 10000].map(pieceText)).toEqual(['25¢', '$1.00', '$2.00', '$5', '$100']);
  expect([5, 25, 100, 200, 500, 10000].map(pieceName)).toEqual(['nickel', 'quarter', 'loonie', 'toonie', '$5 bill', '$100 bill']);
});

test('trays, ranges and box counts per level', () => {
  expect(piecesFor(1)).toEqual([5, 10, 25, 100, 200]);
  expect(piecesFor(2)).toEqual([5, 10, 25, 100, 200, 500, 1000, 2000]);
  expect(piecesFor(3)).toEqual([5, 10, 25, 100, 200, 500, 1000, 2000, 5000, 10000]);
  expect([1, 2, 3].map(rangeOf)).toEqual([[105, 500], [505, 5000], [2005, 10000]]);
  expect([1, 2, 3].map(dollarsColumns)).toEqual([3, 4, 5]);
  expect(DOLLARS_TARGET_MS).toEqual({ build: 20000, count: 15000 });
});

test('dollarsWay is largest first', () => {
  expect(dollarsWay(345, 1)).toEqual([200, 100, 25, 10, 10]);
  expect(dollarsWay(3045, 2)).toEqual([2000, 1000, 25, 10, 10]);
  expect(dollarsWay(9995, 3)).toEqual([5000, 2000, 2000, 500, 200, 200, 25, 25, 25, 10, 10]);
});

test('dollarsWay is valid for every multiple of 5 in every range, in at most 20 pieces', () => {
  for (const level of LEVELS) {
    const [lo, hi] = rangeOf(level);
    for (let c = lo; c <= hi; c += 5) {
      const way = dollarsWay(c, level);
      expect(sum(way)).toBe(c);
      expect(way.every(v => piecesFor(level).includes(v))).toBe(true);
      expect(way.length).toBeLessThanOrEqual(20);
    }
  }
});

for (const level of LEVELS) for (const mode of MODES) {
  test(`${mode} problems for 1000 seeds at dollars level ${level} match`, () => {
    const [lo, hi] = rangeOf(level);
    let unsorted = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      const p = makeDollarsProblem(mode, level, mulberry32(seed));
      const m = p.money!;
      expect(dollarsMatches(p)).toBe(true);
      expect(m.kind).toBe('dollars');
      expect(m.level).toBe(level);
      expect([p.op, p.a, p.b, p.level]).toEqual(['+', 0, 0, 0]);
      expect(m.answer % 5).toBe(0);
      expect(m.answer).toBeGreaterThanOrEqual(lo);
      expect(m.answer).toBeLessThanOrEqual(hi);
      if (mode === 'build') {
        expect(piecesFor(level).includes(m.answer)).toBe(false);
        expect(m.pile).toBeUndefined();
      } else {
        const pile = m.pile!;
        expect(pile.length).toBeGreaterThanOrEqual(level === 1 ? 3 : 4);
        expect(pile.length).toBeLessThanOrEqual(level === 1 ? 6 : 7);
        expect(pile.every(v => piecesFor(level).includes(v))).toBe(true);
        expect(sum(pile)).toBe(m.answer);
        const sorted = [...pile].sort((x, y) => y - x);
        if (pile.some((v, i) => v !== sorted[i])) unsorted++;
      }
    }
    if (mode === 'count') expect(unsorted).toBeGreaterThan(0);
  });
}

test('a level outside 1-3 throws', () => {
  expect(() => makeDollarsProblem('build', 0, mulberry32(1))).toThrow();
  expect(() => makeDollarsProblem('build', 4, mulberry32(1))).toThrow();
});

test('the fixed fallback piles are valid count problems', () => {
  expect(dollarsMatches(dp('count', 1, 340, [200, 100, 25, 10, 5]))).toBe(true);
  expect(dollarsMatches(dp('count', 2, 3725, [2000, 1000, 500, 200, 25]))).toBe(true);
  expect(dollarsMatches(dp('count', 3, 8600, [5000, 2000, 1000, 500, 100]))).toBe(true);
});

test('dollarsMatches enforces the build rules', () => {
  expect(dollarsMatches(dp('build', 1, 345))).toBe(true);
  expect(dollarsMatches(dp('build', 1, 200))).toBe(false); // a toonie
  expect(dollarsMatches(dp('build', 1, 500))).toBe(true); // no $5 bill at level 1
  expect(dollarsMatches(dp('build', 2, 500))).toBe(false); // a $5 bill
  expect(dollarsMatches(dp('build', 3, 10000))).toBe(false); // a $100 bill
  expect(dollarsMatches(dp('count', 3, 10000, [5000, 5000, 5, 5].slice(0, 2).concat([2000, 1000])))).toBe(false); // sum is not 10000
  expect(dollarsMatches(dp('count', 3, 10000, [5000, 2000, 2000, 500, 500]))).toBe(true); // a count total may be $100.00
  expect(dollarsMatches(dp('build', 1, 347))).toBe(false); // not a multiple of 5
  expect(dollarsMatches(dp('build', 1, 100 + 0))).toBe(false); // below the range and a loonie
  expect(dollarsMatches(dp('build', 1, 505))).toBe(false); // above the range
  expect(dollarsMatches(dp('count', 1, 350, [500, 5, 5, 5]))).toBe(false); // a $5 bill is not in the level 1 tray
});

test('dollarsMatches rejects coin problems and a purse', () => {
  expect(dollarsMatches({ op: '+', a: 0, b: 0, level: 0, money: { mode: 'build', level: 3, answer: 37 } })).toBe(false);
  const withPurse = dp('build', 1, 345);
  expect(dollarsMatches({ ...withPurse, money: { ...withPurse.money!, purse: { 25: 1, 10: 1, 5: 1, 1: 1 } } })).toBe(false);
});

test('dollarsKey', () => {
  expect(dollarsKey(dp('build', 1, 345)).startsWith('dollars:')).toBe(true);
  expect(dollarsKey(dp('build', 1, 345))).not.toBe(dollarsKey(dp('build', 1, 350)));
  expect(dollarsKey(dp('count', 1, 340, [200, 100, 25, 10, 5]))).not.toBe(dollarsKey(dp('count', 1, 340, [100, 100, 100, 25, 10, 5].slice(0, 5))));
});

test('dollarsMastered needs level 3 and a full clean window', () => {
  const m = { ...initialOpState(), level: 3, window: [1, 1, 1, 1, 0.6] };
  expect(dollarsMastered(m)).toBe(true);
  expect(dollarsMastered({ ...m, level: 2 })).toBe(false);
  expect(dollarsMastered({ ...m, window: [1, 1, 1, 1] })).toBe(false);
});

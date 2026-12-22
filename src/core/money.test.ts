import { initialOpState } from './adaptive';
import { COINS, coinsFor, greedyCoins, makeMoneyProblem, MONEY_SHARE, moneyKey, moneyMastered, moneyMatches, moneyShareOf, rangeFor } from './money';
import { mulberry32 } from './rng';
import type { MoneyMode, Problem } from './types';
import { answerOf } from './arith';

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const LEVELS = [1, 2, 3];
const MODES: MoneyMode[] = ['build', 'count'];

test('coinsFor and rangeFor', () => {
  expect(coinsFor(1)).toEqual([1, 5, 10]);
  expect(coinsFor(2)).toEqual([1, 5, 10, 25]);
  expect(coinsFor(3)).toEqual([1, 5, 10, 25]);
  expect(rangeFor(1)).toEqual([6, 30]);
  expect(rangeFor(2)).toEqual([11, 50]);
  expect(rangeFor(3)).toEqual([26, 100]);
});

test('MONEY_SHARE is 1/6', () => expect(MONEY_SHARE).toBe(1 / 6));

for (const level of LEVELS) {
  test(`build problems for 1000 seeds at level ${level} match their level`, () => {
    const [lo, hi] = rangeFor(level);
    for (let seed = 1; seed <= 1000; seed++) {
      const p = makeMoneyProblem('build', level, mulberry32(seed));
      expect(moneyMatches(p)).toBe(true);
      expect(p.money!.answer).toBeGreaterThanOrEqual(lo);
      expect(p.money!.answer).toBeLessThanOrEqual(hi);
      expect((COINS as readonly number[]).includes(p.money!.answer)).toBe(false);
      expect([p.op, p.a, p.b, p.level]).toEqual(['+', 0, 0, 0]);
      expect(p.money!.pile).toBeUndefined();
      expect(answerOf(p)).toBe(p.money!.answer);
    }
  });

  test(`count problems for 1000 seeds at level ${level} match their level`, () => {
    const [lo, hi] = rangeFor(level);
    const [minN, maxN] = level === 1 ? [3, 5] : level === 2 ? [3, 6] : [4, 7];
    let unsorted = 0;
    for (let seed = 1; seed <= 1000; seed++) {
      const p = makeMoneyProblem('count', level, mulberry32(seed));
      const pile = p.money!.pile!;
      expect(moneyMatches(p)).toBe(true);
      expect(pile.length).toBeGreaterThanOrEqual(minN);
      expect(pile.length).toBeLessThanOrEqual(maxN);
      expect(pile.every(c => coinsFor(level).includes(c))).toBe(true);
      expect(sum(pile)).toBe(p.money!.answer);
      expect(p.money!.answer).toBeGreaterThanOrEqual(lo);
      expect(p.money!.answer).toBeLessThanOrEqual(hi);
      const sorted = [...pile].sort((x, y) => y - x);
      if (level < 3) expect(pile).toEqual(sorted);
      else if (pile.some((c, i) => c !== sorted[i])) unsorted++;
    }
    if (level === 3) expect(unsorted).toBeGreaterThan(0);
  });
}

const base = (mode: MoneyMode, level: number, answer: number, pile?: number[]): Problem =>
  ({ op: '+', a: 0, b: 0, level: 0, money: { mode, level: level as 1 | 2 | 3, answer, ...(pile ? { pile } : {}) } });

test('moneyMatches rejects broken problems', () => {
  expect(moneyMatches(base('build', 1, 27))).toBe(true);
  expect(moneyMatches({ ...base('build', 1, 27), money: { mode: 'build', level: 1, answer: 27, pile: [10, 10, 5, 1, 1] } })).toBe(false);
  expect(moneyMatches(base('count', 1, 27))).toBe(false);
  expect(moneyMatches(base('build', 1, 31))).toBe(false);
  expect(moneyMatches(base('build', 1, 10))).toBe(false);
  expect(moneyMatches(base('count', 1, 27, [25, 1, 1]))).toBe(false);
  expect(moneyMatches(base('count', 1, 30, [10, 10, 5, 1]))).toBe(false);
  expect(moneyMatches({ ...base('build', 1, 27), shape: 'missing-b' })).toBe(false);
  expect(moneyMatches({ ...base('build', 1, 27), form: 'blocks-number' })).toBe(false);
  expect(moneyMatches({ ...base('build', 1, 27), level: 3 })).toBe(false);
  expect(moneyMatches({ ...base('build', 4, 27) })).toBe(false);
  expect(moneyMatches({ op: '+', a: 1, b: 2, level: 1 })).toBe(false);
});

test('moneyKey tells piles apart and is empty for other problems', () => {
  expect(moneyKey(base('count', 2, 31, [25, 5, 1]))).not.toBe(moneyKey(base('count', 2, 31, [10, 10, 10, 1])));
  expect(moneyKey(base('count', 2, 31, [25, 5, 1]))).toBe(moneyKey(base('count', 2, 31, [25, 5, 1])));
  expect(moneyKey(base('build', 2, 31))).not.toBe(moneyKey(base('count', 2, 31, [25, 5, 1])));
  expect(moneyKey({ op: '+', a: 1, b: 2, level: 1 })).toBe('');
});

test('greedyCoins', () => {
  expect(greedyCoins(37, 3)).toEqual([25, 10, 1, 1]);
  expect(greedyCoins(27, 1)).toEqual([10, 10, 5, 1, 1]);
  for (const level of LEVELS) {
    const [lo, hi] = rangeFor(level);
    for (let n = lo; n <= hi; n++) {
      const coins = greedyCoins(n, level);
      expect(sum(coins)).toBe(n);
      expect(coins.every(c => coinsFor(level).includes(c))).toBe(true);
    }
  }
});

test('moneyShareOf fades when mastered', () => {
  const fresh = initialOpState();
  expect(moneyShareOf(fresh, 1 / 6)).toBe(1 / 6);
  const mastered = { ...initialOpState(), level: 3, window: [1, 1, 1, 1, 0.6] };
  expect(moneyMastered(mastered)).toBe(true);
  expect(moneyShareOf(mastered, 1 / 6)).toBe((1 / 6) * 0.25);
  expect(moneyMastered({ ...mastered, level: 2 })).toBe(false);
  expect(moneyMastered({ ...mastered, window: [1, 1, 1, 1] })).toBe(false);
});

import { initialOpState } from './adaptive';
import { COINS, coinsFor, greedyCoins, makeMoneyProblem, MONEY_PURSE_TARGET_MS, MONEY_SHARE, moneyKey, moneyMastered, moneyMatches, moneyShareOf, passCoins, rangeFor } from './money';
import { canReach, greedyFits, purseWay } from './purse';
import { targetMs } from './levels';
import { mulberry32 } from './rng';
import type { MoneyMode, Problem } from './types';
import { answerOf } from './arith';

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const LEVELS = [1, 2, 3, 4];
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
  if (level < 4) test(`build problems for 1000 seeds at level ${level} match their level`, () => {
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
    if (level >= 3) expect(unsorted).toBeGreaterThan(0);
  });
}

const base = (mode: MoneyMode, level: number, answer: number, pile?: number[]): Problem =>
  ({ op: '+', a: 0, b: 0, level: 0, money: { mode, level: level as 1 | 2 | 3 | 4, answer, ...(pile ? { pile } : {}) } });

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
  const mastered = { ...initialOpState(), level: 4, window: [1, 1, 1, 1, 0.6] };
  expect(moneyMastered(mastered)).toBe(true);
  expect(moneyMastered({ ...mastered, level: 3 })).toBe(false);
  expect(moneyShareOf(mastered, 1 / 6)).toBe((1 / 6) * 0.25);
  expect(moneyMastered({ ...mastered, level: 2 })).toBe(false);
  expect(moneyMastered({ ...mastered, window: [1, 1, 1, 1] })).toBe(false);
});

// ---- Level 4: the purse ----
const FALLBACK = { 25: 0, 10: 3, 5: 2, 1: 2 };
const purseValue = (p: Record<1 | 5 | 10 | 25, number>) => 25 * p[25] + 10 * p[10] + 5 * p[5] + p[1];
const purseProblem = (answer: number, purse: Record<1 | 5 | 10 | 25, number>, level: 3 | 4 = 4): Problem =>
  ({ op: '+', a: 0, b: 0, level: 0, money: { mode: 'build', level, answer, purse } });

test('level 4 uses the four coins and amounts 26-100', () => {
  expect(coinsFor(4)).toEqual([1, 5, 10, 25]);
  expect(rangeFor(4)).toEqual([26, 100]);
});

test('level 4 build problems for 1000 seeds carry a purse the limit bites on', () => {
  let fallbacks = 0;
  for (let seed = 1; seed <= 1000; seed++) {
    const p = makeMoneyProblem('build', 4, mulberry32(seed));
    const m = p.money!;
    const purse = m.purse!;
    expect(moneyMatches(p)).toBe(true);
    expect(m.level).toBe(4);
    expect(m.answer).toBeGreaterThanOrEqual(26);
    expect(m.answer).toBeLessThanOrEqual(100);
    expect((COINS as readonly number[]).includes(m.answer)).toBe(false);
    expect(Object.values(purse).every(n => Number.isInteger(n) && n >= 0)).toBe(true);
    expect(sum(Object.values(purse))).toBeLessThanOrEqual(20);
    expect(canReach(purse, [], m.answer)).toBe(true);
    expect(greedyFits(purse, m.answer)).toBe(false);
    expect(purseValue(purse)).toBeGreaterThan(m.answer); // at least one coin stays spare
    expect(purseWay(purse, m.answer)).not.toBeNull();
    if (m.answer === 37 && JSON.stringify(purse) === JSON.stringify(FALLBACK)) fallbacks++;
  }
  expect(fallbacks).toBeLessThan(10);
});

test('the fallback itself satisfies every rule', () => {
  const p = purseProblem(37, FALLBACK as never);
  expect(moneyMatches(p)).toBe(true);
});

test('moneyMatches rejects a level-4 build that breaks a rule, and a purse anywhere else', () => {
  const { money } = makeMoneyProblem('build', 4, mulberry32(1));
  expect(moneyMatches({ ...base('build', 4, 37) })).toBe(false); // no purse
  expect(moneyMatches(purseProblem(40, { 25: 0, 10: 1, 5: 0, 1: 0 }))).toBe(false); // unreachable
  expect(moneyMatches(purseProblem(37, { 25: 0, 10: 3, 5: 1, 1: 2 }))).toBe(false); // every coin needed: no spare
  expect(moneyMatches(purseProblem(75, { 25: 3, 10: 0, 5: 0, 1: 0 }))).toBe(false); // greedy fits
  expect(moneyMatches(purseProblem(37, { 25: 0, 10: 3, 5: 1, 1: 17 }))).toBe(false); // 21 coins
  expect(moneyMatches(purseProblem(37, FALLBACK as never, 3))).toBe(false); // a purse on level 3
  expect(moneyMatches({ ...base('count', 4, 41, [25, 10, 5, 1]), money: { mode: 'count', level: 4, answer: 41, pile: [25, 10, 5, 1], purse: money!.purse } })).toBe(false);
});

test('level 4 count problems are level 3 with the level field 4', () => {
  const p = makeMoneyProblem('count', 4, mulberry32(3));
  expect(p.money!.level).toBe(4);
  expect(p.money!.purse).toBeUndefined();
});

test('moneyKey tells two purses apart, and levels 1-3 keys are unchanged', () => {
  expect(moneyKey(purseProblem(37, FALLBACK as never))).not.toBe(moneyKey(purseProblem(37, { 25: 0, 10: 4, 5: 1, 1: 2 })));
  expect(moneyKey(base('build', 2, 31))).toBe('money:build:31:');
});

test('passCoins: the purse way when there is a purse, else the greedy way', () => {
  expect(passCoins(purseProblem(37, FALLBACK as never).money!)).toEqual([10, 10, 10, 5, 1, 1]);
  expect(passCoins(base('build', 3, 37).money!)).toEqual([25, 10, 1, 1]);
});

test('the level-4 build target time is longer than the others', () => {
  expect(MONEY_PURSE_TARGET_MS).toBe(25000);
  expect(targetMs(purseProblem(37, FALLBACK as never))).toBe(25000);
  expect(targetMs(base('build', 3, 37))).toBe(15000);
  expect(targetMs(base('count', 3, 41, [25, 10, 5, 1]))).toBe(10000);
});

// ---- Dollars delegation ----
import { dollarsWay } from './dollars';
const dbuild = (answer: number, level: 1 | 2 | 3): Problem => ({ op: '+', a: 0, b: 0, level: 0, money: { kind: 'dollars', mode: 'build', level, answer } });

test('moneyMatches, moneyKey and passCoins know dollars problems', () => {
  expect(moneyMatches(dbuild(345, 1))).toBe(true);
  expect(moneyMatches(dbuild(200, 1))).toBe(false);
  expect(moneyMatches({ ...dbuild(345, 1), money: { ...dbuild(345, 1).money!, kind: 'x' as never } })).toBe(false);
  expect(moneyKey(dbuild(345, 1)).startsWith('dollars:')).toBe(true);
  expect(moneyKey(base('build', 2, 31))).toBe('money:build:31:');
  expect(passCoins(dbuild(345, 1).money!)).toEqual(dollarsWay(345, 1));
});

// ---- moneyChances ----
import { moneyChances } from './money';
const ladder = (level: number, window: number[] = [], calibrationLeft = 0) => ({ level, window, calibrationLeft });

test('moneyChances: dollars off is today\'s share and never dollars', () => {
  const p = { money: ladder(2, [], 10), dollars: ladder(1, [], 10), dollarsOn: false };
  expect(moneyChances(p, 1 / 6)).toEqual({ money: moneyShareOf(p.money, 1 / 6), dollars: 0 });
});

test('moneyChances: both ladders on', () => {
  const on = { dollars: ladder(1, [], 10), dollarsOn: true };
  const coinsMastered = ladder(4, [1, 1, 1, 1, 1]);
  const dollarsMastered = ladder(3, [1, 1, 1, 1, 1]);
  const a = moneyChances({ ...on, money: ladder(3) }, 1 / 6);
  expect(a.money).toBeCloseTo(1 / 6);
  expect(a.dollars).toBeCloseTo(0.5);
  const b = moneyChances({ ...on, money: coinsMastered }, 1 / 6);
  expect(b.money).toBeCloseTo((1 / 6) * 0.625);
  expect(b.dollars).toBeCloseTo(0.8);
  const c = moneyChances({ dollarsOn: true, money: coinsMastered, dollars: dollarsMastered }, 1 / 6);
  expect(c.money).toBeCloseTo((1 / 6) * 0.25);
  expect(c.dollars).toBeCloseTo(0.5);
});

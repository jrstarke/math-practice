import { canReach, coinToTry, greedyFits, purseLeft, purseWay } from './purse';
import { mulberry32, randInt } from './rng';
import type { Purse } from './types';

const A: Purse = { 25: 0, 10: 3, 5: 1, 1: 2 };
const B: Purse = { 25: 1, 10: 1, 5: 0, 1: 3 };
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

test('purseLeft takes the table coins out of the purse, and goes negative for a coin she does not have', () => {
  expect(purseLeft(A, [10, 10, 1])).toEqual({ 25: 0, 10: 1, 5: 1, 1: 1 });
  expect(purseLeft(A, [25])[25]).toBe(-1);
});

test('canReach: the table comes from the purse and what is left can still make the rest', () => {
  expect(canReach(A, [], 37)).toBe(true);
  expect(canReach(A, [], 38)).toBe(false);
  expect(canReach(A, [5, 5], 37)).toBe(false);
  expect(canReach(A, [10, 10, 10], 37)).toBe(true);
  expect(canReach(A, [10, 10, 10, 5, 1, 1], 37)).toBe(true);
  expect(canReach(A, [10, 10, 10, 10], 37)).toBe(false);
  expect(canReach(B, [25, 1, 1, 1], 36)).toBe(false);
  expect(canReach(A, [10, 10, 10, 10, 10], 37)).toBe(false);
});

test('purseWay is a fewest-coins way, largest first, or null', () => {
  expect(purseWay(A, 37)).toEqual([10, 10, 10, 5, 1, 1]);
  expect(purseWay(A, 38)).toBeNull();
  expect(purseWay(B, 36)).toEqual([25, 10, 1]);
  expect(purseWay({ 25: 1, 10: 3, 5: 2, 1: 5 }, 40)).toEqual([25, 10, 5]);
});

test('coinToTry is the largest coin left that fits and keeps the amount reachable, or null when stuck', () => {
  expect(coinToTry(A, [], 37)).toBe(10);
  expect(coinToTry(A, [10, 10, 10], 37)).toBe(5);
  expect(coinToTry(A, [5], 37)).toBe(10);
  expect(coinToTry(B, [25, 1, 1, 1], 36)).toBeNull();
  expect(coinToTry(B, [], 36)).toBe(25);
});

test('greedyFits: does the unlimited best way fit in the purse', () => {
  expect(greedyFits(A, 37)).toBe(false);
  expect(greedyFits({ 25: 1, 10: 1, 5: 0, 1: 4 }, 39)).toBe(true);
  expect(greedyFits(B, 36)).toBe(true);
});

test('purseWay agrees with canReach on 500 random purses, and only uses what the purse holds', () => {
  const rng = mulberry32(7);
  for (let i = 0; i < 500; i++) {
    const purse: Purse = { 25: randInt(rng, 0, 3), 10: randInt(rng, 0, 4), 5: randInt(rng, 0, 3), 1: randInt(rng, 0, 5) };
    for (let target = 26; target <= 100; target++) {
      const way = purseWay(purse, target);
      expect(way !== null).toBe(canReach(purse, [], target));
      if (way) {
        expect(sum(way)).toBe(target);
        expect(Object.values(purseLeft(purse, way)).every(n => n >= 0)).toBe(true);
      }
    }
  }
});

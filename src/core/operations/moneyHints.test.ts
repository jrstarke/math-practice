import { greedyCoins, makeMoneyProblem } from '../money';
import { mulberry32 } from '../rng';
import { hintLimit, solve } from '../solver';
import type { Problem } from '../types';
import { solveMoney } from './moneyHints';

const build = (answer: number, level: 1 | 2 | 3 = 3): Problem => ({ op: '+', a: 0, b: 0, level: 0, money: { mode: 'build', level, answer } });
const count = (pile: number[], level: 1 | 2 | 3 = 3): Problem => ({ op: '+', a: 0, b: 0, level: 0, money: { mode: 'count', level, answer: pile.reduce((a, b) => a + b, 0), pile } });

test('build hint 1: not enough on an empty table, too much when over, exact when equal', () => {
  expect(solveMoney(build(37), [])[0].text).toBe('Not enough yet.');
  expect(solveMoney(build(37), [25, 10])[0].text).toBe('Not enough yet.');
  expect(solveMoney(build(37), [25, 25])[0].text).toBe('Too much. Take a coin off.');
  expect(solveMoney(build(37), [25, 10, 1, 1])[0].text).toBe('Your coins make exactly 37¢. Press Check!');
});

test('build hint 2 names the largest coin that still fits', () => {
  expect(solveMoney(build(37), [])[1].text).toBe('Try adding a quarter (25¢).');
  expect(solveMoney(build(37), [25])[1].text).toBe('Try adding a dime (10¢).');
  expect(solveMoney(build(37), [25, 10])[1].text).toBe('Try adding a penny (1¢).');
  expect(solveMoney(build(33), [25])[1].text).toBe('Try adding a nickel (5¢).');
  expect(solveMoney(build(37), [25, 25])[1].text).toBe('Try taking off the biggest coin.');
  expect(solveMoney(build(37), [25, 10, 1, 1])[1].text).toBe('Press Check when you are ready.');
});

test('build hint 2 never offers a quarter at level 1', () => {
  expect(solveMoney(build(27, 1), [])[1].text).toBe('Try adding a dime (10¢).');
});

test('build has two hints then a pass-only step that shows one way', () => {
  const steps = solveMoney(build(37), []);
  expect(steps).toHaveLength(3);
  expect(hintLimit(steps)).toBe(2);
  expect(steps[2].passOnly).toBe(true);
  expect(steps[2].solved).toBe(true);
  expect(steps[2].text).toBe('One way: 25¢ + 10¢ + 1¢ + 1¢ = 37¢');
});

test('build hints change when the table changes between calls', () => {
  expect(solveMoney(build(37), [])[0].text).not.toBe(solveMoney(build(37), [25, 25])[0].text);
});

test('count hints', () => {
  const steps = solveMoney(count([25, 10, 10, 5, 1, 1]), []);
  expect(steps[0].text).toBe('Start with the biggest coin: 25¢.');
  expect(steps[1].text).toBe('25, 35, 45, 50, 51 ... what comes next?');
  expect(steps).toHaveLength(3);
  expect(hintLimit(steps)).toBe(2);
  expect(steps[2].passOnly).toBe(true);
  expect(steps[2].text).toBe('The answer is 52¢.');
  expect(steps[2].ghosts).toEqual([{ column: 0, digit: 2 }, { column: 1, digit: 5 }]);
});

test('count hints go largest first even when the pile is shuffled', () => {
  expect(solveMoney(count([1, 25, 5, 10, 1, 10]), [])[1].text).toBe('25, 35, 45, 50, 51 ... what comes next?');
});

test('hints 1 and 2 never contain the answer, for 200 seeds of each mode and level', () => {
  for (const level of [1, 2, 3]) for (const mode of ['build', 'count'] as const) for (let seed = 1; seed <= 200; seed++) {
    const p = makeMoneyProblem(mode, level, mulberry32(seed));
    const steps = solveMoney(p, mode === 'build' ? greedyCoins(p.money!.answer, level).slice(0, 1) : []);
    for (const s of steps.slice(0, 2)) expect(s.text).not.toMatch(new RegExp(`(^|[^0-9])${p.money!.answer}(?![0-9])`));
  }
});

test('solve(p) for a coin problem is solveMoney(p, [])', () => {
  const p = build(37);
  expect(solve(p)).toEqual(solveMoney(p, []));
  expect(solve(p, [], [25])).toEqual(solveMoney(p, [25]));
});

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

// ---- Level 4: hints use only the coins in the purse ----
import type { Purse } from '../types';
import { purseLeft } from '../purse';

const A: Purse = { 25: 0, 10: 3, 5: 1, 1: 2 };
const B: Purse = { 25: 1, 10: 1, 5: 0, 1: 3 };
const purseBuild = (answer: number, purse: Purse): Problem => ({ op: '+', a: 0, b: 0, level: 0, money: { mode: 'build', level: 4, answer, purse } });

test('level 4 hint 2 names a coin from the purse (no quarter when there is none)', () => {
  expect(solveMoney(purseBuild(37, A), [])[1].text).toBe('Try adding a dime (10¢).');
  expect(solveMoney(purseBuild(37, A), [10, 10, 10])[1].text).toBe('Try adding a nickel (5¢).');
  expect(solveMoney(purseBuild(37, A), [])[0].text).toBe('Not enough yet.');
});

test('level 4 hint 2 says to take one off when what is left cannot finish it', () => {
  const steps = solveMoney(purseBuild(36, B), [25, 1, 1, 1]);
  expect(steps[0].text).toBe('Not enough yet.');
  expect(steps[1].text).toBe("These coins can't make it with what you have. Take one off.");
});

test('level 4 over and exact keep the same hint 2 as the other levels', () => {
  expect(solveMoney(purseBuild(37, A), [10, 10, 10, 10])[1].text).toBe('Try taking off the biggest coin.');
  expect(solveMoney(purseBuild(37, A), [10, 10, 10, 5, 1, 1])[1].text).toBe('Press Check when you are ready.');
});

test('level 4 step 3 is pass-only and shows a way made of the purse', () => {
  const s = solveMoney(purseBuild(37, A), [])[2];
  expect(s.passOnly).toBe(true);
  expect(s.solved).toBe(true);
  expect(s.text).toBe('One way: 10¢ + 10¢ + 10¢ + 5¢ + 1¢ + 1¢ = 37¢');
});

test('level 4 hint 2 never names a coin the purse has used up', () => {
  const names: Record<number, string> = { 1: 'penny', 5: 'nickel', 10: 'dime', 25: 'quarter' };
  for (let seed = 1; seed <= 200; seed++) {
    const p = makeMoneyProblem('build', 4, mulberry32(seed));
    const purse = p.money!.purse!;
    for (const table of [[], [1], [10], [25], [5, 5], [10, 10, 1]]) {
      if (Object.values(purseLeft(purse, table)).some(n => n < 0)) continue;
      const text = solveMoney(p, table)[1].text;
      const m = /^Try adding a (\w+)/.exec(text);
      if (!m) continue;
      const coin = Number(Object.keys(names).find(k => names[Number(k)] === m[1]));
      expect(purseLeft(purse, table)[coin as 1 | 5 | 10 | 25]).toBeGreaterThan(0);
    }
  }
});

// ---- Dollars ----
import { formatCents, makeDollarsProblem, pieceName, piecesFor } from '../dollars';

const dBuild = (answer: number, level: 1 | 2 | 3): Problem => ({ op: '+', a: 0, b: 0, level: 0, money: { kind: 'dollars', mode: 'build', level, answer } });
const dCount = (pile: number[], level: 1 | 2 | 3): Problem =>
  ({ op: '+', a: 0, b: 0, level: 0, money: { kind: 'dollars', mode: 'count', level, answer: pile.reduce((a, b) => a + b, 0), pile } });

test('dollars build hint 1: not enough, too much, exact', () => {
  expect(solveMoney(dBuild(345, 1), [])[0].text).toBe('Not enough yet.');
  expect(solveMoney(dBuild(345, 1), [200, 200])[0].text).toBe('Too much. Take one off.');
  expect(solveMoney(dBuild(345, 1), [200, 100, 25, 10, 10])[0].text).toBe('Your pieces make exactly $3.45. Press Check!');
});

test('dollars build hint 2 names the largest piece that fits', () => {
  expect(solveMoney(dBuild(345, 1), [])[1].text).toBe('Try adding a toonie ($2.00).');
  expect(solveMoney(dBuild(345, 1), [200])[1].text).toBe('Try adding a loonie ($1.00).');
  expect(solveMoney(dBuild(345, 1), [200, 100])[1].text).toBe('Try adding a quarter (25¢).');
  expect(solveMoney(dBuild(3045, 2), [])[1].text).toBe('Try adding a $20 bill.');
  expect(solveMoney(dBuild(3045, 2), [2000])[1].text).toBe('Try adding a $10 bill.');
  expect(solveMoney(dBuild(8730, 3), [])[1].text).toBe('Try adding a $50 bill.');
  expect(solveMoney(dBuild(345, 1), [200, 200])[1].text).toBe('Try taking off the biggest piece.');
  expect(solveMoney(dBuild(345, 1), [200, 100, 25, 10, 10])[1].text).toBe('Press Check when you are ready.');
});

test('dollars build step 3 is pass-only, solved, and shows one way largest first', () => {
  const a = solveMoney(dBuild(345, 1), [])[2];
  expect(a.passOnly).toBe(true);
  expect(a.solved).toBe(true);
  expect(a.text).toBe('One way: $2.00 + $1.00 + 25¢ + 10¢ + 10¢ = $3.45');
  expect(solveMoney(dBuild(3045, 2), [])[2].text).toBe('One way: $20 + $10 + 25¢ + 10¢ + 10¢ = $30.45');
});

test('dollars count hints: biggest piece, running totals, then a pass-only answer with ghost digits', () => {
  const steps = solveMoney(dCount([100, 200, 25, 10, 10], 1), []);
  expect(steps[0].text).toBe('Start with the biggest piece: $2.00.');
  expect(steps[1].text).toBe('$2.00, $3.00, $3.25, $3.35 ... what comes next?');
  expect(steps[2].text).toBe('The answer is $3.45.');
  expect(steps[2].passOnly).toBe(true);
  expect(steps[2].ghosts).toEqual([{ column: 0, digit: 5 }, { column: 1, digit: 4 }, { column: 2, digit: 3 }]);
});

test('dollars hints for 300 seeds per level: hint 2 names a tray piece that fits, the way sums, two hints then Pass', () => {
  for (const level of [1, 2, 3] as const) {
    for (let seed = 1; seed <= 300; seed++) {
      const p = makeDollarsProblem('build', level, mulberry32(seed));
      const steps = solveMoney(p, []);
      expect(hintLimit(steps)).toBe(2);
      const named = piecesFor(level).filter(v => steps[1].text.startsWith(`Try adding a ${pieceName(v)}`));
      expect(named).toHaveLength(1);
      expect(named[0]).toBeLessThanOrEqual(p.money!.answer);
      expect(named[0]).toBe(Math.max(...piecesFor(level).filter(v => v <= p.money!.answer)));
      expect(steps[2].text.endsWith(` = ${formatCents(p.money!.answer)}`)).toBe(true);
    }
  }
});

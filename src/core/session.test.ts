import { generate } from './generator';
import { matchesLevel } from './levels';
import { pickLevel } from './adaptive';
import { pickOp } from './path';
import { blockStageCap, BLOCK_SHARE } from './blocks';
import { SHAPE_SHARE } from './shapes';
import { defaultProgress, opKey, type OpKey, type Progress } from './progress';
import { mulberry32 } from './rng';
import { FACTOR_SHARE, isStacked } from './stacked';
import { nextProblem as nextProblemWithMoney, recordResult, RECENT_LIMIT, same } from './session';

/** The tests written before coins draw no coin problems unless they ask: money share defaults to 0 here. */
const nextProblem = (p: Progress, recent: Problem[], rng: () => number, shape?: number, block?: number, number?: number, money = 0) =>
  nextProblemWithMoney(p, recent, rng, shape, block, number, money);
import { makePlaceProblem, makeSkipProblem, NUMBER_SHARE, SENSE_MASTERED_FACTOR, senseKey, senseMastered, senseShares } from './sense';
import type { Problem } from './types';

const both: OpKey[] = ['addition', 'subtraction'];
const calibrating = (level: number) => ({ level, window: [], calibrationLeft: 10 });
/** Both operations unlocked at level 4 — the starting point these tests were written against. */
const at4 = () => ({ ...defaultProgress(), unlocked: both, addition: calibrating(4), subtraction: calibrating(4) });

const clean = { wrongSubmits: 0, hintsUsed: 0, passed: false, firstSubmitMs: 1000 };
const TODAY = '2026-11-11';
const record = (p: Progress, problem: Problem, a: typeof clean) => recordResult(p, problem, a, TODAY);

test('nextProblem avoids the last 10 problems', () => {
  const rng = mulberry32(5);
  const recent: Problem[] = [];
  const p = {
    ...defaultProgress(),
    unlocked: both,
    addition: { level: 1, window: [], calibrationLeft: 10 },
    subtraction: { level: 1, window: [], calibrationLeft: 10 },
  };
  for (let i = 0; i < 200; i++) {
    const n = nextProblem(p, recent, rng, SHAPE_SHARE, BLOCK_SHARE, 0);
    expect(recent.some(r => r.op === n.op && r.a === n.a && r.b === n.b && r.shape === n.shape && r.c === n.c && r.form === n.form)).toBe(false);
    recent.push(n);
    if (recent.length > RECENT_LIMIT) recent.shift();
  }
});

test('a new player only gets addition', () => {
  const rng = mulberry32(6);
  for (let i = 0; i < 50; i++) expect(nextProblem(defaultProgress(), [], rng).op).toBe('+');
});

test('nextProblem mixes unlocked operations', () => {
  const rng = mulberry32(6);
  const ops = new Set<string>();
  for (let i = 0; i < 50; i++) ops.add(nextProblem(at4(), [], rng).op);
  expect(ops).toEqual(new Set(['+', '-']));
});

test('recordResult: clean answer extends streak and best', () => {
  const r = record({ ...at4(), streak: 4, bestStreak: 4, total: 10 }, { op: '+', a: 34, b: 25, level: 4 }, clean);
  expect(r.progress.streak).toBe(5);
  expect(r.progress.bestStreak).toBe(5);
  expect(r.progress.total).toBe(11);
});

test.each([{ wrongSubmits: 1 }, { hintsUsed: 1 }, { passed: true }])('recordResult %o resets streak, keeps best', over => {
  const r = record({ ...at4(), streak: 4, bestStreak: 9, total: 10 }, { op: '+', a: 34, b: 25, level: 4 }, { ...clean, ...over });
  expect(r.progress.streak).toBe(0);
  expect(r.progress.bestStreak).toBe(9);
  expect(r.progress.total).toBe(10);
});

test('clean off-level answer still counts toward the total', () => {
  const start = { ...at4(), total: 7 }; // current addition level is 4
  const r = record(start, { op: '+', a: 23, b: 4, level: 3 }, clean);
  expect(r.progress.total).toBe(8);
  expect(r.progress.addition).toEqual(start.addition);
});

test('recordResult only adapts on current-level problems', () => {
  const start = at4();
  const off = record(start, { op: '+', a: 23, b: 4, level: 3 }, { ...clean, passed: true });
  expect(off.progress.addition).toEqual(start.addition);
  expect(off.levelChange).toBe(0);
  const on = record(start, { op: '+', a: 34, b: 25, level: 4 }, { ...clean, passed: true });
  expect(on.progress.addition.level).toBe(3);
  expect(on.levelChange).toBe(-1);
  expect(start.addition.level).toBe(4); // input not mutated
});

test('recordResult updates the matching operation only', () => {
  const r = record(at4(), { op: '-', a: 57, b: 23, level: 4 }, { ...clean, passed: true });
  expect(r.progress.subtraction.level).toBe(3);
  expect(r.progress.addition.level).toBe(4);
});

test('a level-up to addition 2 reports the unlock on that answer', () => {
  const start = { ...defaultProgress(), addition: calibrating(1) };
  const once = record(start, { op: '+', a: 3, b: 4, level: 1 }, clean);
  const r = record(once.progress, { op: '+', a: 2, b: 5, level: 1 }, clean); // second clean in calibration → level 2
  expect(r.levelChange).toBe(1);
  expect(r.unlocked).toEqual(['subtraction']);
  expect(r.progress.unlocked).toEqual(['addition', 'subtraction']);
});

test('no unlock is reported when subtraction is already unlocked', () => {
  const p = { ...defaultProgress(), unlocked: both, addition: { level: 5, window: [], calibrationLeft: 0 } };
  expect(record(p, { op: '+', a: 34, b: 25, level: 5 }, clean).unlocked).toEqual([]);
});

// ---- Cap and welcome (Task 3) ----

const fourOps: OpKey[] = ['addition', 'subtraction', 'multiplication', 'division'];
const settled = (level: number, window: number[] = []) => ({ level, window, calibrationLeft: 0 });
const withDivision = (mult: number, div: number) => ({
  ...defaultProgress(), unlocked: fourOps,
  addition: settled(8), subtraction: settled(7), multiplication: settled(mult), division: settled(div, [1, 1, 1, 1]),
});

test('the three problems after an unlock are the new operation, then the mix resumes', () => {
  const nearDivision = {
    ...defaultProgress(), unlocked: ['addition', 'subtraction', 'multiplication'] as OpKey[],
    addition: settled(8), subtraction: settled(7), multiplication: calibrating(1),
  };
  // Two clean calibrating answers take multiplication to 2, which unlocks division.
  let p = record(nearDivision, { op: '×', a: 2, b: 3, level: 1 }, clean).progress;
  const r = record(p, { op: '×', a: 2, b: 4, level: 1 }, clean);
  expect(r.unlocked).toEqual(['division']);
  p = r.progress;
  const rng = mulberry32(14);
  for (let i = 0; i < 3; i++) {
    const n = nextProblem(p, [], rng);
    expect(n.op).toBe('÷');
    p = record(p, n, i === 1 ? { ...clean, passed: true } : clean).progress; // Pass still counts down
  }
  expect(p.welcome).toBeNull();
  const ops = new Set(Array.from({ length: 100 }, () => nextProblem(p, [], rng).op));
  expect(ops.size).toBeGreaterThan(1);
});

test('a welcome reloaded with 2 left gives exactly 2 more', () => {
  let p: Progress = { ...withDivision(5, 1), division: calibrating(1), welcome: { op: 'division', left: 2 } };
  const rng = mulberry32(15);
  for (let i = 0; i < 2; i++) {
    const n = nextProblem(p, [], rng);
    expect(n.op).toBe('÷');
    p = record(p, n, clean).progress;
  }
  expect(p.welcome).toBeNull();
});

test('an off-level welcome problem still counts down', () => {
  const p = { ...withDivision(5, 3), welcome: { op: 'division' as OpKey, left: 3 } };
  expect(record(p, { op: '÷', a: 12, b: 2, level: 1 }, clean).progress.welcome).toEqual({ op: 'division', left: 2 });
});

// ---- No cap (user decision 2026-11-02): division climbs on its own once unlocked ----

test('division climbs past multiplication when she finds it easier', () => {
  const r = record(withDivision(3, 4), { op: '÷', a: 21, b: 3, level: 4 }, clean);
  expect(r.progress.division.level).toBe(5);
  expect(r.levelChange).toBe(1);
});

test('nextProblem serves division above multiplication\'s level', () => {
  const p = { ...withDivision(3, 4), division: settled(4) };
  const rng = mulberry32(16);
  const levels = new Set<number>();
  for (let i = 0; i < 3000; i++) { const n = nextProblem(p, [], rng); if (n.op === '÷') levels.add(n.level); }
  expect(levels.has(5)).toBe(true);
});

describe('the day streak', () => {
  const sum: Problem = { op: '+', a: 2, b: 3, level: 1 };

  test('the 10th right answer of the day completes day 1', () => {
    let p = defaultProgress();
    const done: (number | null)[] = [];
    for (let i = 0; i < 10; i++) {
      const r = recordResult(p, sum, clean, TODAY);
      p = r.progress;
      done.push(r.dayDone);
    }
    expect(done).toEqual([null, null, null, null, null, null, null, null, null, 1]);
    expect(p.day).toEqual({ date: TODAY, right: 10, days: 1, lastDone: TODAY, practised: 1 });
  });

  test('a right answer after hints and wrong tries counts toward the day', () => {
    const r = recordResult(defaultProgress(), sum, { ...clean, hintsUsed: 2, wrongSubmits: 1 }, TODAY);
    expect(r.progress.day.right).toBe(1);
  });

  test('a Pass never counts, even as the would-be 10th answer', () => {
    const p = { ...defaultProgress(), day: { date: TODAY, right: 9, days: 2, lastDone: '2026-11-10', practised: 2 } };
    const r = recordResult(p, sum, { ...clean, passed: true }, TODAY);
    expect(r.dayDone).toBeNull();
    expect(r.progress.day).toEqual(p.day);
  });
});

// ---- Shape problems (Task 4) ----
const atLevels = (add: number, sh = 1): Progress => ({
  ...defaultProgress(),
  unlocked: both,
  addition: calibrating(add),
  subtraction: calibrating(add),
  shapes: { addition: calibrating(sh), subtraction: calibrating(sh) },
});

test('share 1 on a default progress gives stage-1 missing-b that matches its level', () => {
  const rng = mulberry32(1);
  for (let i = 0; i < 30; i++) {
    const n = nextProblem(defaultProgress(), [], rng, 1, BLOCK_SHARE, 0);
    expect(n.shape).toBe('missing-b');
    expect(n.stage).toBe(1);
    expect(matchesLevel(n)).toBe(true);
  }
});

test('share 0 never gives a shape and leaves the rng sequence as before', () => {
  const a = mulberry32(9), b = mulberry32(9);
  const p = at4();
  for (let i = 0; i < 50; i++) {
    const n = nextProblem(p, [], a, 0, 0, 0);
    expect(n.shape).toBeUndefined();
    const op = pickOp(p, b);
    expect(n).toEqual(generate(op, pickLevel(p[opKey(op)], b), b));
  }
});

test('stage never exceeds 3 or the arithmetic level', () => {
  const rng = mulberry32(2);
  const hi = atLevels(6);
  const seen = new Set<number>();
  for (let i = 0; i < 100; i++) seen.add(nextProblem(hi, [], rng, 1, BLOCK_SHARE, 0).stage!);
  expect(Math.max(...seen)).toBeLessThanOrEqual(3);
  expect([...seen]).toEqual([1]);
  const lo = atLevels(2, 3);
  for (let i = 0; i < 100; i++) expect(nextProblem(lo, [], rng, 1, BLOCK_SHARE, 0).stage!).toBeLessThanOrEqual(2);
});

test('no shape during a welcome', () => {
  const rng = mulberry32(3);
  const p = { ...atLevels(4), welcome: { op: 'subtraction' as OpKey, left: 3 } };
  for (let i = 0; i < 100; i++) {
    const n = nextProblem(p, [], rng, 1);
    if (n.op === '-') expect(n.shape).toBeUndefined();
  }
});

test('a shape problem is not suppressed by the same plain problem in recent', () => {
  const rng = mulberry32(4);
  const recent: Problem[] = [{ op: '+', a: 6, b: 4, level: 1 }];
  const seen = new Set<string>();
  for (let i = 0; i < 300; i++) {
    const n = nextProblem(defaultProgress(), recent, rng, 1);
    seen.add(`${n.a}+${n.b}`);
  }
  expect(seen.has('6+4')).toBe(true);
});

test('shape answers adapt only the shape ladder', () => {
  const start = atLevels(4);
  const prob: Problem = { op: '+', a: 6, b: 4, level: 1, shape: 'missing-b', stage: 1 };
  const r = record(start, prob, clean);
  expect(r.progress.shapes.addition.window.length).toBe(1);
  expect(r.progress.addition).toEqual(start.addition);
  expect(r.levelChange).toBe(0);
  expect(r.unlocked).toEqual([]);
  expect(r.progress.streak).toBe(start.streak + 1);
  const miss = record(start, prob, { ...clean, passed: true });
  expect(miss.progress.addition.level).toBe(4);
  expect(miss.progress.shapes.addition.level).toBe(1);
  const other = record(start, { ...prob, stage: 2 }, clean);
  expect(other.progress.shapes).toEqual(start.shapes);
  expect(other.progress.total).toBe(start.total + 1);
});

test('two perfect shape answers raise the stage only when arithmetic allows', () => {
  const prob: Problem = { op: '+', a: 6, b: 4, level: 1, shape: 'missing-b', stage: 1 };
  const run = (p: Progress) => record(record(p, prob, clean).progress, prob, clean).progress.shapes.addition.level;
  expect(run(atLevels(2))).toBe(2);
  expect(run(atLevels(1))).toBe(1);
});

test('an identical shape problem in recent is held back by the repeat check at share 1', () => {
  const p = { ...defaultProgress(), unlocked: ['addition' as OpKey] };
  const first = nextProblem(p, [], mulberry32(1), 1);
  expect(first.shape).toBeDefined();
  let repeats = 0;
  for (let seed = 1; seed < 400; seed++) {
    if (same(nextProblem(p, [], mulberry32(seed), 1), first)) repeats++; // the generator does produce it unchecked
    expect(same(nextProblem(p, [first], mulberry32(seed), 1), first)).toBe(false);
  }
  expect(repeats).toBeGreaterThan(0);
});

// ---- Block problems (Task 3) ----
const atBlocks = (add: number, bl = 1): Progress => ({ ...atLevels(add), blocks: { addition: calibrating(bl), subtraction: calibrating(bl) } });

test('block share 1 gives form problems within the block cap; x/div and welcome stay ordinary', () => {
  const rng = mulberry32(21);
  const p = atBlocks(6, 3);
  for (let i = 0; i < 100; i++) {
    const n = nextProblem(p, [], rng, 0, 1, 0);
    expect(n.form).toBeDefined();
    expect(n.stage!).toBeLessThanOrEqual(blockStageCap(p, opKey(n.op) as 'addition' | 'subtraction'));
  }
  const mul = { ...withDivision(5, 3), blocks: p.blocks };
  for (let i = 0; i < 200; i++) {
    const n = nextProblem(mul, [], rng, 0, 1, 0);
    if (n.op === '×' || n.op === '÷') expect(n.form).toBeUndefined();
  }
  const w = { ...atBlocks(4), welcome: { op: 'subtraction' as OpKey, left: 3 } };
  for (let i = 0; i < 100; i++) {
    const n = nextProblem(w, [], rng, 0, 1, 0);
    if (n.op === '-') expect(n.form).toBeUndefined();
  }
});

test('block share 0 leaves output and rng consumption as before', () => {
  const a = mulberry32(31), b = mulberry32(31);
  const p = at4();
  for (let i = 0; i < 50; i++) {
    const n = nextProblem(p, [], a, 0, 0, 0);
    const op = pickOp(p, b);
    expect(n).toEqual(generate(op, pickLevel(p[opKey(op)], b), b));
  }
});

test('the shape draw wins over the block draw', () => {
  const rng = mulberry32(41);
  for (let i = 0; i < 50; i++) {
    const n = nextProblem(atBlocks(5), [], rng, 1, 1, 0);
    expect(n.shape).toBeDefined();
    expect(n.form).toBeUndefined();
  }
});

test('default shares at addition level 5 split about 1/3 shape, 1/6 block, 1/2 ordinary', () => {
  const rng = mulberry32(51);
  const p = { ...defaultProgress(), addition: settled(5) };
  let shape = 0, block = 0, plain = 0;
  const N = 6000;
  for (let i = 0; i < N; i++) {
    const n = nextProblem(p, [], rng, SHAPE_SHARE, BLOCK_SHARE, 0);
    if (n.shape) shape++; else if (n.form) block++; else plain++;
  }
  expect(Math.abs(shape / N - 1 / 3)).toBeLessThan(0.03);
  expect(Math.abs(block / N - 1 / 6)).toBeLessThan(0.03);
  expect(Math.abs(plain / N - 1 / 2)).toBeLessThan(0.03);
});

test('block answers adapt only the block ladder', () => {
  const start = atBlocks(4);
  const prob: Problem = { op: '+', a: 6, b: 4, level: 1, stage: 1, form: 'blocks-blocks' };
  const r = record(start, prob, clean);
  expect(r.progress.blocks.addition.window.length).toBe(1);
  expect(r.progress.addition).toEqual(start.addition);
  expect(r.progress.shapes).toEqual(start.shapes);
  expect(r.levelChange).toBe(0);
  expect(r.unlocked).toEqual([]);
  const miss = record(start, prob, { ...clean, passed: true });
  expect(miss.progress.addition).toEqual(start.addition);
  expect(miss.progress.blocks.addition.level).toBe(1);
  const other = record(start, { ...prob, stage: 2 }, clean);
  expect(other.progress.blocks).toEqual(start.blocks);
  expect(other.progress.total).toBe(start.total + 1);
});

test('the same a and b in two forms are different problems (the real repeat check)', () => {
  const x: Problem = { op: '+', a: 6, b: 4, level: 1, form: 'blocks-blocks' };
  expect(same(x, { ...x, form: 'number-blocks' })).toBe(false);
  expect(same(x, { ...x })).toBe(true);
  expect(same(x, { ...x, form: undefined })).toBe(false);
  expect(same(x, { ...x, b: 5 })).toBe(false);
});

// ---- Number-sense problems (Task 5) ----
const flat = (n: Problem) => `${n.op}${n.a},${n.b},L${n.level},${n.shape ?? ''},${n.form ?? ''},${n.stage ?? ''},${n.c ?? ''}`;

test('numberShare 0 gives the same first 30 problems for seed 1 as before number sense', () => {
  const rng = mulberry32(1);
  const got = Array.from({ length: 30 }, () => flat(nextProblem(at4(), [], rng, 1 / 3, 1 / 4, 0)));
  expect(got).toEqual([
    "-10,9,L1,missing-b,,1,",
    "-59,24,L4,,,,",
    "+5,1,L1,missing-b,,1,",
    "-1,1,L1,missing-b,,1,",
    "-7,4,L1,missing-b,,1,",
    "+22,37,L4,,,,",
    "+7,2,L1,missing-b,,1,",
    "+8,1,L1,missing-b,,1,",
    "-99,86,L4,,,,",
    "-9,3,L1,missing-b,,1,",
    "-99,21,L4,,,,",
    "+3,5,L1,missing-b,,1,",
    "-9,3,L1,missing-b,,1,",
    "+51,36,L4,,,,",
    "+3,5,L1,missing-b,,1,",
    "+12,27,L4,,,,",
    "+10,22,L4,,,,",
    "+32,23,L4,,,,",
    "+11,13,L4,,,,",
    "-9,3,L1,,number-blocks,1,",
    "+27,60,L4,,,,",
    "-5,5,L1,missing-b,,1,",
    "+60,29,L4,,,,",
    "+4,8,L2,,blocks-number,1,",
    "-2,2,L1,,blocks-number,1,",
    "-92,90,L4,,,,",
    "+6,3,L1,,blocks-blocks,1,",
    "-7,2,L1,,blocks-number,1,",
    "-17,9,L2,,number-blocks,1,",
    "+15,13,L4,,,,",
  ]);
});

test('numberShare 0 draws from the rng exactly as often as before (239 draws for those 30 problems)', () => {
  const r = mulberry32(1);
  let calls = 0;
  const rng = () => { calls++; return r(); };
  for (let i = 0; i < 30; i++) nextProblem(at4(), [], rng, 1 / 3, 1 / 4, 0);
  expect(calls).toBe(239);
});

test('numberShare 1 gives both kinds, all matching their level', () => {
  const kinds = new Set<string>();
  for (let seed = 1; seed <= 200; seed++) {
    const n = nextProblem(at4(), [], mulberry32(seed), 1 / 3, 1 / 4, 1);
    expect(n.sense).toBeDefined();
    expect(matchesLevel(n)).toBe(true);
    kinds.add(n.sense!.kind);
  }
  expect(kinds).toEqual(new Set(['skip', 'place']));
});

test('a pending welcome gives no sense problem; an answered one leaves welcome alone', () => {
  const w = { ...at4(), welcome: { op: 'subtraction' as OpKey, left: 3 } };
  const rng = mulberry32(5);
  for (let i = 0; i < 100; i++) expect(nextProblem(w, [], rng, 1 / 3, 1 / 4, 1).sense).toBeUndefined();
  const prob = makeSkipProblem(1, mulberry32(2));
  expect(record(w, prob, clean).progress.welcome).toEqual({ op: 'subtraction', left: 3 });
  const plusW = { ...at4(), welcome: { op: 'addition' as OpKey, left: 3 } };
  expect(record(plusW, prob, clean).progress.welcome).toEqual({ op: 'addition', left: 3 });
});

test('senseShares quarters a mastered kind; senseMastered needs level 3, a full window, mean >= 0.8', () => {
  const base = 1 / 6;
  const p = defaultProgress();
  expect(senseShares(p, base)).toEqual({ skip: base / 2, place: base / 2 });
  const m = { ...p, numbers: { skip: p.numbers.skip, place: settled(3, [1, 1, 1, 1, 1]) } };
  expect(senseShares(m, base).skip).toBeCloseTo(1 / 12, 12);
  expect(senseShares(m, base).place).toBeCloseTo(1 / 48, 12);
  expect(SENSE_MASTERED_FACTOR).toBe(0.25);
  expect(NUMBER_SHARE).toBe(1 / 6);
  expect(senseMastered(settled(2, [1, 1, 1, 1, 1]))).toBe(false);
  expect(senseMastered(settled(3, [1, 1, 1, 1]))).toBe(false);
  expect(senseMastered(settled(3, [1, 1, 0.5, 0.5, 0.5]))).toBe(false);
  expect(senseMastered(settled(3, [0.79, 0.79, 0.79, 0.79, 0.79]))).toBe(false);
  expect(senseMastered(settled(3, [0.8, 0.8, 0.8, 0.8, 0.8]))).toBe(true);
});

test('sense answers adapt only their own ladder', () => {
  const start = at4();
  const prob = makeSkipProblem(1, mulberry32(3));
  const r = record(start, prob, clean);
  expect(r.progress.numbers.skip.window).toEqual([1]);
  expect(r.progress.numbers.place).toEqual(start.numbers.place);
  expect(r.progress.addition).toEqual(start.addition);
  expect(r.progress.subtraction).toEqual(start.subtraction);
  expect(r.progress.shapes).toEqual(start.shapes);
  expect(r.progress.blocks).toEqual(start.blocks);
  expect(r.progress.unlocked).toEqual(start.unlocked);
  expect(r.levelChange).toBe(0);
  expect(r.unlocked).toEqual([]);
  expect(r.progress.streak).toBe(start.streak + 1);
  expect(r.progress.total).toBe(start.total + 1);
  for (const over of [{ passed: true }, { wrongSubmits: 1, hintsUsed: 1 }]) {
    const m = record(start, prob, { ...clean, ...over });
    expect(m.progress.addition.level).toBe(4);
    expect(m.progress.numbers.skip.window.length).toBe(1);
    expect(m.progress.numbers.skip.window[0]).toBeLessThan(1);
  }
  const pl = record(start, makePlaceProblem(1, mulberry32(3)), clean);
  expect(pl.progress.numbers.place.window).toEqual([1]);
  expect(pl.progress.numbers.skip).toEqual(start.numbers.skip);
});

test('a sense answer at another stage changes only streak and total', () => {
  const start = at4();
  const r = record(start, makeSkipProblem(2, mulberry32(3)), clean);
  expect(r.progress.numbers).toEqual(start.numbers);
  expect(r.progress.streak).toBe(start.streak + 1);
  expect(r.progress.total).toBe(start.total + 1);
});

test('same tells skip rows with a different blank apart, and equal rows equal', () => {
  const row = (r: (number | null)[]): Problem => ({ op: '+', a: 0, b: 0, level: 0, sense: { kind: 'skip', style: 'gap', stage: 2, answer: 20, row: r, step: 5, dir: 1 } });
  const a = row([10, 15, null, 25, 30]);
  expect(same(a, row([10, null, 20, 25, 30]))).toBe(false);
  expect(same(a, row([10, 15, null, 25, 30]))).toBe(true);
  expect(same(a, { op: '+', a: 0, b: 0, level: 0 })).toBe(false);
  expect(senseKey(a)).toBe('skip:gap:10,15,_,25,30');
  const pl: Problem = { op: '+', a: 0, b: 0, level: 0, sense: { kind: 'place', style: 'worth', stage: 2, answer: 40, n: 49, place: 'tens' } };
  expect(senseKey(pl)).toBe('place:worth:49:tens');
  expect(senseKey({ op: '+', a: 0, b: 0, level: 0 })).toBe('');
});

test('a mastered ladder is drawn about a quarter as often over 4000 draws', () => {
  const count = (p: Progress) => {
    const rng = mulberry32(8);
    let place = 0;
    for (let i = 0; i < 4000; i++) if (nextProblem(p, [], rng, 0, 0, 1 / 3).sense?.kind === 'place') place++;
    return place;
  };
  const open = count(at4());
  const mast = count({ ...at4(), numbers: { skip: at4().numbers.skip, place: settled(3, [1, 1, 1, 1, 1]) } });
  expect(open).toBeGreaterThan(400);
  expect(Math.abs(mast / open - 0.25)).toBeLessThan(0.08);
});

// ---- Coin problems ----
import { MONEY_COUNT_SHARE, MONEY_MASTERED_FACTOR, MONEY_SHARE, moneyKey } from './money';
import { makeMoneyProblem } from './money';
import { maxAnswerLength, targetMs } from './levels';
import { MONEY_TARGET_MS } from './money';

const NS = 0; // no number sense in these tests
const draw = (p: Progress, seed: number, moneyShare: number) => nextProblem(p, [], mulberry32(seed), 0, 0, NS, moneyShare);

test('moneyShare 0 gives the same first 30 problems and the same rng draws as before coins', () => {
  const rng = mulberry32(1);
  const got = Array.from({ length: 30 }, () => flat(nextProblem(at4(), [], rng, 1 / 3, 1 / 4, 0, 0)));
  expect(got.slice(0, 3)).toEqual(["-10,9,L1,missing-b,,1,", "-59,24,L4,,,,", "+5,1,L1,missing-b,,1,"]);
  const r = mulberry32(1);
  let calls = 0;
  const counting = () => { calls++; return r(); };
  for (let i = 0; i < 30; i++) nextProblem(at4(), [], counting, 1 / 3, 1 / 4, 0, 0);
  expect(calls).toBe(239);
});

test('MONEY_SHARE is 1/6, count share 1/4, mastered factor 1/4', () => {
  expect(MONEY_SHARE).toBe(1 / 6);
  expect(MONEY_COUNT_SHARE).toBe(1 / 4);
  expect(MONEY_MASTERED_FACTOR).toBe(0.25);
});

test('moneyShare 1 gives only coin problems, each matching, about one in four count-a-pile', () => {
  let count = 0;
  const rng = mulberry32(3);
  for (let i = 0; i < 400; i++) {
    const m = nextProblem(at4(), [], rng, 0, 0, NS, 1);
    expect(m.money).toBeDefined();
    expect(matchesLevel(m)).toBe(true);
    if (m.money!.mode === 'count') count++;
  }
  expect(count / 400).toBeGreaterThan(0.15);
  expect(count / 400).toBeLessThan(0.35);
});

test('while calibrating a coin problem is at her coin level', () => {
  const p = { ...at4(), money: calibrating(2) };
  for (let seed = 1; seed <= 100; seed++) expect(draw(p, seed, 1).money!.level).toBe(2);
});

test('a pending welcome gives no coin problem; an answered coin problem leaves welcome alone', () => {
  const w = { ...at4(), welcome: { op: 'subtraction' as OpKey, left: 3 } };
  const rng = mulberry32(5);
  for (let i = 0; i < 100; i++) expect(nextProblem(w, [], rng, 0, 0, NS, 1).money).toBeUndefined();
  const prob = makeMoneyProblem('build', 2, mulberry32(2));
  expect(record(w, prob, clean).progress.welcome).toEqual({ op: 'subtraction', left: 3 });
});

test('a coin problem at her level updates progress.money only; at another level changes nothing', () => {
  const p = { ...at4(), money: calibrating(2) };
  const at = record(p, makeMoneyProblem('build', 2, mulberry32(2)), clean).progress;
  expect(at.money.window).toEqual([1]);
  expect(at.addition).toEqual(p.addition);
  expect(at.numbers).toEqual(p.numbers);
  const other = record(p, makeMoneyProblem('build', 3, mulberry32(2)), clean).progress;
  expect(other.money).toEqual(p.money);
});

test('a clean coin answer still adds to the streak and total; a pass scores 0', () => {
  const p = { ...at4(), money: calibrating(2) };
  const r = record(p, makeMoneyProblem('count', 2, mulberry32(4)), clean).progress;
  expect(r.streak).toBe(1);
  expect(r.total).toBe(1);
  const passed = record({ ...p, money: settled(2, []) }, makeMoneyProblem('count', 2, mulberry32(4)), { ...clean, passed: true }).progress;
  expect(passed.money.window).toEqual([0]);
});

test('same() tells different piles apart and equal piles together', () => {
  const a = makeMoneyProblem('count', 3, mulberry32(1));
  const b = makeMoneyProblem('count', 3, mulberry32(1));
  expect(same(a, b)).toBe(true);
  let other = makeMoneyProblem('count', 3, mulberry32(2));
  for (let s = 3; moneyKey(other) === moneyKey(a); s++) other = makeMoneyProblem('count', 3, mulberry32(s));
  expect(same(a, other)).toBe(false);
});

test('targetMs, matchesLevel and maxAnswerLength know coin problems', () => {
  const build = makeMoneyProblem('build', 3, mulberry32(1));
  const count = { ...makeMoneyProblem('count', 3, mulberry32(1)), money: { mode: 'count' as const, level: 3 as const, answer: 100, pile: [25, 25, 25, 25] } };
  expect(targetMs(build)).toBe(MONEY_TARGET_MS.build);
  expect(targetMs(count)).toBe(MONEY_TARGET_MS.count);
  expect(matchesLevel(build)).toBe(true);
  expect(matchesLevel({ ...build, money: { ...build.money!, answer: 101 } })).toBe(false);
  expect(maxAnswerLength(count)).toBe(3);
});

test('level 3 mastered moves the money ladder up to level 4; at 4 it stays', () => {
  const p = { ...at4(), money: settled(3, [1, 1, 1, 1]) };
  expect(record(p, makeMoneyProblem('build', 3, mulberry32(2)), clean).progress.money.level).toBe(4);
  const top = { ...at4(), money: settled(4, [1, 1, 1, 1]) };
  expect(record(top, makeMoneyProblem('build', 4, mulberry32(2)), clean).progress.money.level).toBe(4);
});

test('a level-4 coin problem is not scored while her ladder is at level 3', () => {
  const p = { ...at4(), money: settled(3, []) };
  expect(record(p, makeMoneyProblem('build', 4, mulberry32(2)), clean).progress.money).toEqual(p.money);
});

// ---- Dollars ----
import { makeDollarsProblem } from './dollars';

const dollarsOn = (over: Partial<Progress> = {}): Progress => ({ ...at4(), money: settled(3), dollars: calibrating(2), dollarsOn: true, ...over });

test('dollars off: only coin problems, however the dollars ladder looks', () => {
  const p = { ...at4(), money: settled(3), dollars: settled(3), dollarsOn: false };
  const rng = mulberry32(5);
  for (let i = 0; i < 200; i++) expect(nextProblem(p, [], rng, 0, 0, NS, 1).money!.kind).toBeUndefined();
});

test('dollars on: about half the money problems are dollars, each matching its level, about one in four count-a-pile', () => {
  let dollars = 0, count = 0;
  const rng = mulberry32(3);
  for (let i = 0; i < 400; i++) {
    const m = nextProblem(dollarsOn(), [], rng, 0, 0, NS, 1);
    expect(matchesLevel(m)).toBe(true);
    if (m.money!.kind === 'dollars') {
      dollars++;
      expect(m.money!.level).toBe(2); // calibrating: her dollars level
      if (m.money!.mode === 'count') count++;
    }
  }
  expect(dollars / 400).toBeGreaterThan(0.35);
  expect(dollars / 400).toBeLessThan(0.65);
  expect(count / dollars).toBeGreaterThan(0.15);
  expect(count / dollars).toBeLessThan(0.35);
});

test('a dollars problem at her dollars level updates progress.dollars only; at another level changes nothing; a pass scores 0', () => {
  const p = dollarsOn();
  const at = record(p, makeDollarsProblem('build', 2, mulberry32(2)), clean).progress;
  expect(at.dollars.window).toEqual([1]);
  expect(at.money).toEqual(p.money);
  expect(at.addition).toEqual(p.addition);
  expect(record(p, makeDollarsProblem('build', 3, mulberry32(2)), clean).progress.dollars).toEqual(p.dollars);
  const passed = record({ ...p, dollars: settled(2) }, makeDollarsProblem('count', 2, mulberry32(4)), { ...clean, passed: true }).progress;
  expect(passed.dollars.window).toEqual([0]);
});

test('the coin ladder first reaching level 3 turns dollars on, and it stays on after a drop', () => {
  let p: Progress = { ...at4(), money: calibrating(2) };
  expect(p.dollarsOn).toBe(false);
  p = record(p, makeMoneyProblem('build', 2, mulberry32(1)), clean).progress;
  expect(p.dollarsOn).toBe(false);
  p = record(p, makeMoneyProblem('build', 2, mulberry32(2)), clean).progress;
  expect(p.money.level).toBe(3);
  expect(p.dollarsOn).toBe(true);
  p = record(p, makeMoneyProblem('build', 3, mulberry32(3)), { ...clean, passed: true }).progress;
  expect(p.money.level).toBe(2);
  expect(p.dollarsOn).toBe(true);
});

test('same() tells different dollars piles apart', () => {
  const a = makeDollarsProblem('count', 1, mulberry32(1));
  expect(same(a, makeDollarsProblem('count', 1, mulberry32(1)))).toBe(true);
  let other = makeDollarsProblem('count', 1, mulberry32(2));
  for (let s = 3; same(a, other); s++) other = makeDollarsProblem('count', 1, mulberry32(s));
  expect(same(a, other)).toBe(false);
});

// The missing-factor view of a stacked division (display only): `asFactor` is set after the problem is picked.
const divisionOnly = (level: number): Progress => ({
  ...defaultProgress(), unlocked: ['division'], division: { level, window: [], calibrationLeft: 0 },
});
const pickDivision = (level: number, seed: number, factorShare?: number) =>
  nextProblemWithMoney(divisionOnly(level), [], mulberry32(seed), 0, 0, 0, 0, factorShare);

test('factorShare 1: every stacked division at level 8 is a missing factor, and there are stacked ones', () => {
  let stacked = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const p = pickDivision(8, seed, 1);
    if (isStacked(p)) { stacked++; expect(p.asFactor).toBe(true); } else expect(p.asFactor).toBeUndefined();
  }
  expect(stacked).toBeGreaterThanOrEqual(20);
});

test('factorShare 1 never flags a division fact, or any other operation', () => {
  for (let seed = 1; seed <= 100; seed++) {
    expect(pickDivision(1, seed, 1).asFactor).toBeUndefined();
    const near = pickDivision(6, seed, 1); // level 6 sometimes draws a level 7 problem, which does stack
    expect(near.asFactor === true).toBe(isStacked(near));
    for (const key of ['multiplication', 'addition'] as const) {
      const p = { ...defaultProgress(), unlocked: [key], [key]: { level: key === 'addition' ? 4 : 8, window: [], calibrationLeft: 0 } } as Progress;
      expect(nextProblemWithMoney(p, [], mulberry32(seed), 0, 0, 0, 0, 1).asFactor).toBeUndefined();
    }
  }
});

test('factorShare 0 flags nothing and draws nothing extra; factorShare 1 draws exactly one more for a stacked division', () => {
  const counted = (seed: number, share: number) => {
    const r = mulberry32(seed);
    let calls = 0;
    const p = nextProblemWithMoney(divisionOnly(8), [], () => { calls++; return r(); }, 0, 0, 0, 0, share);
    return { p, calls };
  };
  let checked = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const off = counted(seed, 0);
    expect(off.p.asFactor).toBeUndefined();
    const on = counted(seed, 1);
    if (isStacked(off.p)) { expect(on.calls).toBe(off.calls + 1); checked++; }
    else expect(on.calls).toBe(off.calls);
  }
  expect(checked).toBeGreaterThan(0);
});

test('the default share is FACTOR_SHARE, about a third of the stacked divisions', () => {
  expect(FACTOR_SHARE).toBeCloseTo(1 / 3);
  let stacked = 0, factor = 0;
  for (let seed = 1; seed <= 600; seed++) {
    const p = pickDivision(8, seed);
    if (isStacked(p)) { stacked++; if (p.asFactor) factor++; }
  }
  expect(factor / stacked).toBeGreaterThan(0.25);
  expect(factor / stacked).toBeLessThan(0.42);
});

import { makeSkipProblem, senseMatches } from './sense';
import { matchesLevel } from './levels';
import { mulberry32 } from './rng';
import type { Problem, Sense } from './types';

const mk = (s: Partial<Sense>, extra: Partial<Problem> = {}): Problem => ({
  op: '+', a: 0, b: 0, level: 0, ...extra,
  sense: { kind: 'skip', style: 'next', stage: 1, answer: 30, row: [10, 15, 20, 25, null], step: 5, dir: 1, ...s },
});
const place = (s: Partial<Sense>, extra: Partial<Problem> = {}): Problem => ({
  op: '+', a: 0, b: 0, level: 0, ...extra, sense: { kind: 'place', style: 'blocks', stage: 1, answer: 47, n: 47, ...s },
});
const worth = (s: Partial<Sense> = {}, choices = [4, 40, 90]): Problem =>
  place({ style: 'worth', stage: 2, n: 49, place: 'tens', answer: 40, ...s }, { choices });

test('valid skip next', () => expect(senseMatches(mk({}))).toBe(true));
test('two blanks', () => expect(senseMatches(mk({ row: [10, null, 20, 25, null] }))).toBe(false));
test('broken progression', () => expect(senseMatches(mk({ row: [10, 15, 21, 25, null] }))).toBe(false));
test('answer not the blank term', () => expect(senseMatches(mk({ answer: 31 }))).toBe(false));
test('negative term', () => expect(senseMatches(mk({ row: [-5, 0, 5, 10, null], answer: 15 }))).toBe(false));
test('over limit stage 1', () => expect(senseMatches(mk({ row: [80, 85, 90, 95, null], answer: 100 }))).toBe(true));
test('over limit stage 1 (105)', () => expect(senseMatches(mk({ row: [85, 90, 95, 100, null], answer: 105 }))).toBe(false));
test('stage 3 step 5 limit 100', () =>
  expect(senseMatches(mk({ stage: 3, row: [115, 110, 105, 100, null], answer: 95, dir: -1 }))).toBe(false));
test('stage 3 step 10 limit 1000', () =>
  expect(senseMatches(mk({ stage: 3, row: [960, 970, 980, 990, null], answer: 1000, step: 10 }))).toBe(true));
test('stage 3 step 100 over limit', () =>
  expect(senseMatches(mk({ stage: 3, row: [600, 700, 800, 900, null], answer: 1000, step: 100 }))).toBe(true));
test('stage 3 step 10 over 1000', () =>
  expect(senseMatches(mk({ stage: 3, row: [970, 980, 990, 1000, null], answer: 1010, step: 10 }))).toBe(false));
test('stage 3 down', () =>
  expect(senseMatches(mk({ stage: 3, row: [30, 25, 20, 15, null], answer: 10, dir: -1 }))).toBe(true));
test('wrong dir', () =>
  expect(senseMatches(mk({ stage: 3, row: [30, 25, 20, 15, null], answer: 10, dir: 1 }))).toBe(false));
test('gap blank at 0 or 4', () => {
  expect(senseMatches(mk({ stage: 2, style: 'gap', row: [null, 15, 20, 25, 30], answer: 10 }))).toBe(false);
  expect(senseMatches(mk({ stage: 2, style: 'gap', row: [10, 15, 20, 25, null], answer: 30 }))).toBe(false);
});
test('gap blank at 2', () =>
  expect(senseMatches(mk({ stage: 2, style: 'gap', row: [10, 15, null, 25, 30], answer: 20 }))).toBe(true));
test('next blank elsewhere', () =>
  expect(senseMatches(mk({ row: [10, 15, null, 25, 30], answer: 20 }))).toBe(false));
test('stage 1 step 2 not allowed', () =>
  expect(senseMatches(mk({ row: [2, 4, 6, 8, null], answer: 10, step: 2 }))).toBe(false));
test('stage 1 start not multiple of step', () =>
  expect(senseMatches(mk({ row: [11, 16, 21, 26, null], answer: 31 }))).toBe(false));
test('stage 1 gap not allowed', () =>
  expect(senseMatches(mk({ style: 'gap', row: [10, 15, null, 25, 30], answer: 20 }))).toBe(false));
test('valid place blocks', () => expect(senseMatches(place({}))).toBe(true));
test('blocks with choices', () => expect(senseMatches(place({}, { choices: [1, 2, 3] }))).toBe(false));
test('blocks n out of range', () => expect(senseMatches(place({ n: 100, answer: 100 }))).toBe(false));
test('valid worth', () => expect(senseMatches(worth())).toBe(true));
test('worth 2 choices', () => expect(senseMatches(worth({}, [4, 40]))).toBe(false));
test('worth duplicates', () => expect(senseMatches(worth({}, [40, 40, 90]))).toBe(false));
test('worth answer not in choices', () => expect(senseMatches(worth({}, [4, 41, 90]))).toBe(false));
test('worth zero choice', () => expect(senseMatches(worth({}, [0, 40, 90]))).toBe(false));
test('worth stage 2 hundreds not allowed', () => expect(senseMatches(worth({ n: 49, place: 'hundreds' }))).toBe(false));
test('worth stage 3 hundreds', () =>
  expect(senseMatches(worth({ stage: 3, n: 523, place: 'hundreds', answer: 500 }, [5, 500, 50]))).toBe(true));
test('plain problem with sense extras fails', () => expect(senseMatches(place({}, { level: 1 }))).toBe(false));
test('shape set fails', () => expect(senseMatches(place({}, { shape: 'missing-b' }))).toBe(false));

describe('makeSkipProblem', () => {
  const gen = (stage: number) => Array.from({ length: 400 }, (_, i) => makeSkipProblem(stage, mulberry32(i + 1)));
  const terms = (p: Problem) => {
    const s = p.sense!;
    const first = (s.row!.find(v => v !== null) as number) - s.dir! * s.step! * s.row!.findIndex(v => v !== null);
    return [0, 1, 2, 3, 4].map(i => first + s.dir! * s.step! * i);
  };

  test.each([1, 2, 3])('stage %i: valid, progression, answer, non-negative', stage => {
    for (const p of gen(stage)) {
      expect(senseMatches(p)).toBe(true);
      expect(matchesLevel(p)).toBe(true);
      const s = p.sense!;
      expect(s.kind).toBe('skip');
      expect(s.stage).toBe(stage);
      const t = terms(p);
      expect(s.answer).toBe(t[s.row!.indexOf(null)]);
      t.forEach((v, i) => { if (i > 0) expect(v - t[i - 1]).toBe(s.dir! * s.step!); });
      expect(Math.min(...t)).toBeGreaterThanOrEqual(0);
    }
  });

  test('stage 1', () => {
    for (const p of gen(1)) {
      const s = p.sense!;
      expect(s.style).toBe('next');
      expect([5, 10]).toContain(s.step);
      expect(s.row![0]! % s.step!).toBe(0);
    }
  });

  test('stage 2', () => {
    const ps = gen(2);
    expect(new Set(ps.map(p => p.sense!.step))).toEqual(new Set([2, 5, 10]));
    expect(new Set(ps.map(p => p.sense!.style))).toEqual(new Set(['next', 'gap']));
    for (const p of ps) {
      expect(p.sense!.dir).toBe(1);
      expect(Math.max(...terms(p))).toBeLessThanOrEqual(100);
    }
  });

  test('stage 3', () => {
    const ps = gen(3);
    const has = (f: (p: Problem) => boolean) => ps.some(f);
    for (const st of [2, 5, 10]) {
      expect(has(p => p.sense!.dir === -1 && p.sense!.step === st && Math.max(...terms(p)) <= 100)).toBe(true);
    }
    for (const st of [10, 100]) for (const d of [1, -1]) {
      expect(has(p => p.sense!.step === st && p.sense!.dir === d)).toBe(true);
    }
    expect(has(p => p.sense!.step === 100 && Math.max(...terms(p)) > 100)).toBe(true);
    expect(has(p => p.sense!.step === 10 && Math.max(...terms(p)) > 100)).toBe(true);
    expect(new Set(ps.map(p => p.sense!.style))).toEqual(new Set(['next', 'gap']));
  });

  test('gap blanks are at 1, 2 and 3', () => {
    const blanks = new Set(gen(3).concat(gen(2)).filter(p => p.sense!.style === 'gap').map(p => p.sense!.row!.indexOf(null)));
    expect(blanks).toEqual(new Set([1, 2, 3]));
  });

  test('stage outside 1..3 throws', () => {
    expect(() => makeSkipProblem(4, mulberry32(1))).toThrow();
    expect(() => makeSkipProblem(0, mulberry32(1))).toThrow();
  });
});

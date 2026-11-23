import { BLOCK_SHARE, blockChoices, blockStageCap, makeBlockProblem } from './blocks';
import { blockLevelsFor, FORMS, isTapForm } from './blockTables';
import { matchesLevel } from './levels';
import { resultOf } from './arith';
import { mulberry32 } from './rng';
import { defaultProgress } from './progress';

test('BLOCK_SHARE is 1/4', () => expect(BLOCK_SHARE).toBe(1 / 4));

test('blockLevelsFor and isTapForm', () => {
  expect(blockLevelsFor(1)).toEqual([1, 2]);
  expect(blockLevelsFor(2)).toEqual([3, 4]);
  expect(blockLevelsFor(3)).toEqual([5, 6]);
  expect(blockLevelsFor(0)).toEqual([]);
  expect(blockLevelsFor(4)).toEqual([]);
  expect(isTapForm('blocks-number')).toBe(false);
  expect(isTapForm('blocks-blocks')).toBe(true);
  expect(isTapForm('number-blocks')).toBe(true);
  expect(isTapForm(undefined)).toBe(false);
});

test('blockChoices: 3 distinct integers in 0..99 including the result', () => {
  for (let r = 0; r <= 99; r++) {
    for (let seed = 0; seed < 50; seed++) {
      const c = blockChoices(r, mulberry32(seed));
      expect(c).toHaveLength(3);
      expect(new Set(c).size).toBe(3);
      expect(c.every(v => Number.isInteger(v) && v >= 0 && v <= 99)).toBe(true);
      expect(c).toContain(r);
    }
  }
});

test('blockChoices: wrong answers for 34 come from the candidates', () => {
  const allowed = new Set([43, 24, 44, 33, 35]);
  for (let seed = 0; seed < 300; seed++) {
    for (const v of blockChoices(34, mulberry32(seed))) if (v !== 34) expect(allowed.has(v)).toBe(true);
  }
});

test('blockChoices: the result lands in every slot', () => {
  const slots = new Set<number>();
  for (let seed = 0; seed < 200; seed++) slots.add(blockChoices(34, mulberry32(seed)).indexOf(34));
  expect([...slots].sort()).toEqual([0, 1, 2]);
});

test.each([['+'], ['-']] as const)('makeBlockProblem %s is valid', op => {
  const forms = new Set<string>();
  for (const stage of [1, 2, 3]) {
    const min = blockLevelsFor(stage)[0];
    for (let arith = min; arith <= 9; arith++) {
      for (let seed = 0; seed < 200; seed++) {
        const p = makeBlockProblem(op, stage, arith, mulberry32(seed * 31 + arith));
        expect(matchesLevel(p)).toBe(true);
        expect(blockLevelsFor(stage)).toContain(p.level);
        expect(p.level).toBeLessThanOrEqual(arith);
        expect(p.shape).toBeUndefined();
        expect(p.stage).toBe(stage);
        expect(FORMS).toContain(p.form);
        expect(p.choices !== undefined).toBe(isTapForm(p.form));
        forms.add(p.form!);
        expect(resultOf(p)).toBeGreaterThanOrEqual(0);
        expect(resultOf(p)).toBeLessThanOrEqual(99);
      }
    }
  }
  expect(forms.size).toBe(3);
});

test('blockStageCap follows the arithmetic level', () => {
  const p = defaultProgress();
  const expected: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 2, 5: 3, 6: 3, 7: 3, 8: 3, 9: 3 };
  for (const [lvl, stage] of Object.entries(expected)) {
    p.addition.level = Number(lvl);
    expect(blockStageCap(p, 'addition')).toBe(stage);
  }
});

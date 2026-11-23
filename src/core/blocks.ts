import { generate } from './generator';
import { resultOf } from './arith';
import { BLOCK_MAX_STAGE } from './adaptive';
import { blockLevelsFor, FORMS, isTapForm } from './blockTables';
import type { Progress, ShapeKey } from './progress';
import type { Rng } from './rng';
import type { Problem } from './types';

export { blockLevelsFor, FORMS, isTapForm };

/** About 1 in 4 add/sub problems is shown as base-ten blocks. */
export const BLOCK_SHARE = 1 / 4;

/** A block stage never exceeds BLOCK_MAX_STAGE; levels 1-2 give stage 1, 3-4 stage 2, 5+ stage 3. */
export function blockStageCap(p: Progress, key: ShapeKey): number {
  return Math.min(BLOCK_MAX_STAGE, Math.ceil(p[key].level / 2));
}

/** Wrong answers a child could give for `result`, as pairs: off by one or two, off by a ten (and one), digits swapped. */
function wrongPairs(result: number): [number, number][] {
  const r = result;
  const pairs: [number, number][] = [
    [r + 1, r + 2], [r + 10, r + 11], [r + 1, r + 10],
    [r - 1, r - 2], [r - 10, r - 11], [r - 1, r - 10],
    [r - 1, r + 1], [r - 10, r + 10], [r - 1, r + 10], [r - 10, r + 1],
  ];
  const t = Math.floor(r / 10);
  const o = r % 10;
  if (r >= 10 && t !== o) {
    const sw = o * 10 + t;
    for (const v of [sw + 1, sw - 1, r + 1, r - 1, r + 10, r - 10]) pairs.push([sw, v]);
  }
  const ok = (v: number) => v >= 1 && v <= 99 && v !== r;
  return pairs.filter(([x, y]) => ok(x) && ok(y) && x !== y);
}

/**
 * Three distinct answers in 1..99 including `result` (1..99), the correct one in a random slot. 0 is never a choice:
 * it draws as an empty picture. So that the right picture cannot be found by its size, the rng first picks where the
 * result sits among the three numbers (smallest, middle or largest, from those possible), then a wrong pair, then
 * shuffles.
 */
export function blockChoices(result: number, rng: Rng): number[] {
  const groups: [number, number][][] = [[], [], []]; // by how many wrongs are below the result
  for (const pair of wrongPairs(result)) groups[pair.filter(v => v < result).length].push(pair);
  const open = groups.filter(g => g.length > 0);
  const group = open[Math.floor(rng() * open.length)];
  const out = [result, ...group[Math.floor(rng() * group.length)]];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Build a block problem. The rng is drawn in this fixed order:
 * 1. the level, from blockLevelsFor(stage) that are <= arithLevel (one draw);
 * 2. the base problem, via generate(op, level, rng);
 * 3. the form, from FORMS (one draw);
 * 4. for tap forms, blockChoices.
 * A tap form whose result is 0 would show an empty picture, so then all of 1-3 are drawn again (typed blocks-number
 * may have 0).
 */
export function makeBlockProblem(op: '+' | '-', stage: number, arithLevel: number, rng: Rng): Problem {
  const levels = blockLevelsFor(stage).filter(l => l <= arithLevel);
  if (levels.length === 0) {
    throw new Error(`No block problem for ${op} stage ${stage} at arithmetic level ${arithLevel}`);
  }
  for (;;) {
    const level = levels[Math.floor(rng() * levels.length)];
    const base = generate(op, level, rng);
    const form = FORMS[Math.floor(rng() * FORMS.length)];
    const p: Problem = { ...base, stage, form };
    if (!isTapForm(form)) return p;
    const result = resultOf(p);
    if (result === 0) continue;
    p.choices = blockChoices(result, rng);
    return p;
  }
}

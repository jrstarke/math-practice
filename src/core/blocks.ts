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

/** Three distinct answers in 0..99 including `result`, the correct one in a random slot. Two draws pick wrongs, then shuffle. */
export function blockChoices(result: number, rng: Rng): number[] {
  const t = Math.floor(result / 10);
  const o = result % 10;
  const cands: number[] = [];
  if (t !== o && result >= 10) cands.push(o * 10 + t);
  cands.push(result + 10, result - 10, result + 1, result - 1);
  const valid = cands.filter((v, i) => v >= 0 && v <= 99 && v !== result && cands.indexOf(v) === i);
  const pool = [...valid];
  const picked: number[] = [];
  for (let k = 0; k < 2; k++) picked.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  const out = [result, ...picked];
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
 */
export function makeBlockProblem(op: '+' | '-', stage: number, arithLevel: number, rng: Rng): Problem {
  const levels = blockLevelsFor(stage).filter(l => l <= arithLevel);
  if (levels.length === 0) {
    throw new Error(`No block problem for ${op} stage ${stage} at arithmetic level ${arithLevel}`);
  }
  const level = levels[Math.floor(rng() * levels.length)];
  const base = generate(op, level, rng);
  const form = FORMS[Math.floor(rng() * FORMS.length)];
  const p: Problem = { ...base, stage, form };
  if (isTapForm(form)) p.choices = blockChoices(resultOf(p), rng);
  return p;
}

import { DOLLARS_MAX_STAGE, MONEY_MAX_STAGE, pickLevel, SENSE_MAX_STAGE, update, type LevelChange } from './adaptive';
import { countRightAnswer } from './days';
import { generate } from './generator';
import { targetMs } from './levels';
import { applyUnlocks, pickOp } from './path';
import { opKey, type OpKey, type Progress, type ShapeKey } from './progress';
import type { Rng } from './rng';
import { score } from './scoring';
import { blockStageCap, BLOCK_SHARE, makeBlockProblem } from './blocks';
import { makeShapeProblem, SHAPE_SHARE, stageCap } from './shapes';
import { makeMoneyProblem, MONEY_COUNT_SHARE, MONEY_SHARE, moneyChances, moneyKey } from './money';
import { makeDollarsProblem } from './dollars';
import { makePlaceProblem, makeSkipProblem, NUMBER_SHARE, senseKey, senseShares } from './sense';
import { FACTOR_SHARE, isStacked } from './stacked';
import type { Op, Problem } from './types';

export const RECENT_LIMIT = 10;
const MAX_TRIES = 50;

export interface AttemptInput {
  wrongSubmits: number;
  hintsUsed: number;
  passed: boolean;
  firstSubmitMs: number;
}

/** The repeat check: the same problem, in the same shape or block form. */
export const same = (x: Problem, y: Problem) => x.op === y.op && x.a === y.a && x.b === y.b && x.shape === y.shape && x.c === y.c && x.form === y.form && senseKey(x) === senseKey(y) && moneyKey(x) === moneyKey(y);

/** Pick an unlocked operation and a level, and generate a problem not seen in `recent`. */
export function nextProblem(p: Progress, recent: Problem[], rng: Rng, shapeShare: number = SHAPE_SHARE, blockShare: number = BLOCK_SHARE, numberShare: number = NUMBER_SHARE, moneyShare: number = MONEY_SHARE, factorShare: number = FACTOR_SHARE): Problem {
  if (numberShare > 0 && !(p.welcome !== null && p.welcome.left > 0)) {
    const shares = senseShares(p, numberShare);
    const r = rng();
    const kind = r < shares.skip ? 'skip' : r < shares.skip + shares.place ? 'place' : null;
    if (kind) {
      const make = kind === 'skip' ? makeSkipProblem : makePlaceProblem;
      const stage = Math.min(pickLevel(p.numbers[kind], rng, SENSE_MAX_STAGE), SENSE_MAX_STAGE);
      let problem = make(stage, rng);
      for (let i = 1; i < MAX_TRIES && recent.some(x => same(x, problem)); i++) problem = make(stage, rng);
      return problem;
    }
  }
  const chances = moneyChances(p, moneyShare);
  if (moneyShare > 0 && !(p.welcome !== null && p.welcome.left > 0) && rng() < chances.money) {
    const dollars = chances.dollars > 0 && rng() < chances.dollars; // dollars off draws nothing extra
    const mode = rng() < MONEY_COUNT_SHARE ? 'count' : 'build';
    const stages = dollars ? DOLLARS_MAX_STAGE : MONEY_MAX_STAGE;
    const level = Math.min(pickLevel(dollars ? p.dollars : p.money, rng, stages), stages);
    const make = dollars ? makeDollarsProblem : makeMoneyProblem;
    let problem = make(mode, level, rng);
    for (let i = 1; i < MAX_TRIES && recent.some(x => same(x, problem)); i++) problem = make(mode, level, rng);
    return problem;
  }
  const op: Op = pickOp(p, rng);
  const key = opKey(op);
  const welcoming = p.welcome !== null && p.welcome.op === key && p.welcome.left > 0;
  if ((op === '+' || op === '-') && shapeShare > 0 && !welcoming && rng() < shapeShare) {
    const sk = key as ShapeKey;
    const cap = stageCap(p, sk);
    const stage = Math.min(pickLevel(p.shapes[sk], rng, cap), cap);
    let problem = makeShapeProblem(op, stage, p[sk].level, rng);
    for (let i = 1; i < MAX_TRIES && recent.some(r => same(r, problem)); i++) {
      problem = makeShapeProblem(op, stage, p[sk].level, rng);
    }
    return problem;
  }
  if ((op === '+' || op === '-') && blockShare > 0 && !welcoming && rng() < blockShare) {
    const sk = key as ShapeKey;
    const cap = blockStageCap(p, sk);
    const stage = Math.min(pickLevel(p.blocks[sk], rng, cap), cap);
    let problem = makeBlockProblem(op, stage, p[sk].level, rng);
    for (let i = 1; i < MAX_TRIES && recent.some(r => same(r, problem)); i++) {
      problem = makeBlockProblem(op, stage, p[sk].level, rng);
    }
    return problem;
  }
  const level = pickLevel(p[key], rng);
  let problem = generate(op, level, rng);
  for (let i = 1; i < MAX_TRIES && recent.some(r => same(r, problem)); i++) {
    problem = generate(op, level, rng);
  }
  if (op === '÷' && factorShare > 0 && isStacked(problem) && rng() < factorShare) return { ...problem, asFactor: true };
  return problem;
}

/** Apply a finished problem to progress: streak and total, the day streak (on `today`, a local 'YYYY-MM-DD'), the
 * welcome countdown, adaptation if it was at the current level, then unlocks. `dayDone` is the new days-in-a-row
 * count when this answer completes the day. */
export function recordResult(p: Progress, problem: Problem, a: AttemptInput, today: string): { progress: Progress; levelChange: LevelChange; unlocked: OpKey[]; dayDone: number | null } {
  const clean = a.wrongSubmits === 0 && a.hintsUsed === 0 && !a.passed;
  const streak = clean ? p.streak + 1 : 0;
  const key = opKey(problem.op);
  const welcome = problem.sense || problem.money ? p.welcome : p.welcome && p.welcome.op === key ? (p.welcome.left > 1 ? { ...p.welcome, left: p.welcome.left - 1 } : null) : p.welcome;
  const counted = a.passed ? { streak: p.day, completed: null } : countRightAnswer(p.day, today);
  const dayDone = counted.completed;
  const progress: Progress = { ...p, streak, bestStreak: Math.max(p.bestStreak, streak), total: p.total + (clean ? 1 : 0), welcome, day: counted.streak };

  if (problem.money?.kind === 'dollars') {
    if (problem.money.level !== p.dollars.level) return { progress, levelChange: 0, unlocked: [], dayDone };
    const { state } = update(p.dollars, score({ ...a, targetMs: targetMs(problem) }), DOLLARS_MAX_STAGE);
    progress.dollars = state;
    return { progress, levelChange: 0, unlocked: [], dayDone };
  }
  if (problem.money) {
    if (problem.money.level !== p.money.level) return { progress, levelChange: 0, unlocked: [], dayDone };
    const { state } = update(p.money, score({ ...a, targetMs: targetMs(problem) }), MONEY_MAX_STAGE);
    progress.money = state;
    progress.dollarsOn = p.dollarsOn || state.level >= 3; // dollars starts the first time the coin ladder reaches level 3, and stays
    return { progress, levelChange: 0, unlocked: [], dayDone };
  }
  if (problem.sense) {
    const kind = problem.sense.kind;
    if (problem.sense.stage !== p.numbers[kind].level) return { progress, levelChange: 0, unlocked: [], dayDone };
    const { state } = update(p.numbers[kind], score({ ...a, targetMs: targetMs(problem) }), SENSE_MAX_STAGE);
    progress.numbers = { ...p.numbers, [kind]: state };
    return { progress, levelChange: 0, unlocked: [], dayDone };
  }
  if (problem.shape) {
    const sk = key as ShapeKey;
    if (problem.stage !== p.shapes[sk].level) return { progress, levelChange: 0, unlocked: [], dayDone };
    const { state } = update(p.shapes[sk], score({ ...a, targetMs: targetMs(problem) }), stageCap(p, sk));
    progress.shapes = { ...p.shapes, [sk]: state };
    return { progress, levelChange: 0, unlocked: [], dayDone };
  }
  if (problem.form) {
    const sk = key as ShapeKey;
    if (problem.stage !== p.blocks[sk].level) return { progress, levelChange: 0, unlocked: [], dayDone };
    const { state } = update(p.blocks[sk], score({ ...a, targetMs: targetMs(problem) }), blockStageCap(p, sk));
    progress.blocks = { ...p.blocks, [sk]: state };
    return { progress, levelChange: 0, unlocked: [], dayDone };
  }
  if (problem.level !== p[key].level) return { progress, levelChange: 0, unlocked: [], dayDone };

  const { state, change } = update(p[key], score({ ...a, targetMs: targetMs(problem) }));
  progress[key] = state;
  return { ...applyUnlocks(progress), levelChange: change, dayDone };
}

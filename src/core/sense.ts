import { randInt, type Rng } from './rng';
import type { DigitPlace, Problem, SenseStyle } from './types';

/** Time within which a first-try answer counts as "quick", per sense style. */
export const SENSE_TARGET_MS: Record<SenseStyle, number> = { next: 8000, gap: 9000, worth: 6000, blocks: 8000 };

const PLACE_VALUE: Record<DigitPlace, number> = { hundreds: 100, tens: 10, ones: 1 };

const isInt = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v);

function skipMatches(p: Problem): boolean {
  const s = p.sense!;
  if (s.n !== undefined || s.place !== undefined || p.choices !== undefined) return false;
  const { row, step, dir } = s;
  if (!Array.isArray(row) || row.length !== 5 || !isInt(step) || (dir !== 1 && dir !== -1)) return false;
  const blank = row.indexOf(null);
  if (blank < 0 || row.lastIndexOf(null) !== blank) return false;
  if (s.style === 'next') { if (blank !== 4) return false; }
  else if (s.style === 'gap') { if (s.stage < 2 || blank < 1 || blank > 3) return false; }
  else return false;

  let limit = 100;
  if (s.stage === 1) {
    if (dir !== 1 || (step !== 5 && step !== 10)) return false;
  } else if (s.stage === 2) {
    if (dir !== 1 || (step !== 2 && step !== 5 && step !== 10)) return false;
  } else {
    if (step === 10 || step === 100) limit = 1000;
    else if (step === 2 || step === 5) { if (dir !== -1) return false; }
    else return false;
  }

  const anchor = row.findIndex(v => v !== null);
  const first = (row[anchor] as number) - dir * step * anchor;
  const terms = [0, 1, 2, 3, 4].map(i => first + dir * step * i);
  if (!terms.every(t => isInt(t) && t >= 0 && t <= limit)) return false;
  if (!row.every((v, i) => v === null || v === terms[i])) return false;
  if (s.stage === 1 && terms[0] % step !== 0) return false;
  return s.answer === terms[blank];
}

function placeMatches(p: Problem): boolean {
  const s = p.sense!;
  if (s.row !== undefined || s.step !== undefined || s.dir !== undefined) return false;
  const n = s.n;
  if (!isInt(n)) return false;
  if (s.stage === 1) {
    return s.style === 'blocks' && s.place === undefined && p.choices === undefined && n >= 10 && n <= 99 && s.answer === n;
  }
  if (s.style !== 'worth') return false;
  const lo = s.stage === 2 ? 11 : 100;
  const hi = s.stage === 2 ? 99 : 999;
  if (n < lo || n > hi) return false;
  const digits = String(n);
  if (s.stage === 2 && digits.includes('0')) return false;
  const place = s.place;
  if (place === undefined || !(place in PLACE_VALUE)) return false;
  if (s.stage === 2 && place === 'hundreds') return false;
  const digit = Math.floor(n / PLACE_VALUE[place]) % 10;
  const worth = digit * PLACE_VALUE[place];
  if (s.answer !== worth) return false;
  const ch = p.choices;
  if (!Array.isArray(ch) || ch.length !== 3 || !ch.every(isInt) || new Set(ch).size !== 3) return false;
  if (!ch.includes(worth)) return false;
  return worth === 0 || !ch.includes(0);
}

/** True iff a sense problem satisfies the rules of its kind, style and stage. Pure: knows nothing of levels or sessions. */
export function senseMatches(p: Problem): boolean {
  const s = p.sense;
  if (s === undefined) return false;
  if (p.op !== '+' || p.a !== 0 || p.b !== 0 || p.level !== 0) return false;
  if (p.shape !== undefined || p.form !== undefined || p.c !== undefined) return false;
  if (!isInt(s.stage) || s.stage < 1 || s.stage > 3 || !isInt(s.answer)) return false;
  if (s.kind === 'skip') return skipMatches(p);
  if (s.kind === 'place') return placeMatches(p);
  return false;
}

/**
 * Build a skip-counting problem. The rng is drawn in this fixed order:
 * 1. stage 3 only: the variant, 'down' or 'tens' (50/50);
 * 2. the step, from the stage/variant's set;
 * 3. stage 3 'tens' only: the direction (50/50; otherwise implied);
 * 4. the first term, uniform over those that keep all five terms in range (stage 1: multiples of the step);
 * 5. stages 2 and 3: the style, 'next' or 'gap' (50/50; stage 1 is always 'next', no draw);
 * 6. 'gap' only: the blank index, uniform in {1, 2, 3}.
 */
export function makeSkipProblem(stage: number, rng: Rng): Problem {
  if (!Number.isInteger(stage) || stage < 1 || stage > 3) throw new Error(`No skip problem for stage ${stage}`);
  let tens = false;
  if (stage === 3) tens = rng() < 0.5;
  const steps = stage === 1 ? [5, 10] : stage === 2 ? [2, 5, 10] : tens ? [10, 100] : [2, 5, 10];
  const step = steps[Math.floor(rng() * steps.length)];
  let dir: 1 | -1 = stage === 3 && !tens ? -1 : 1;
  if (stage === 3 && tens) dir = rng() < 0.5 ? 1 : -1;
  const limit = tens ? 1000 : 100;
  const span = limit - 4 * step;
  const k = stage === 1 ? step : 1;
  const low = randInt(rng, 0, Math.floor(span / k)) * k;
  const first = dir === 1 ? low : low + 4 * step;
  const style: SenseStyle = stage === 1 || rng() < 0.5 ? 'next' : 'gap';
  const blank = style === 'next' ? 4 : randInt(rng, 1, 3);
  const full = [0, 1, 2, 3, 4].map(i => first + dir * step * i);
  const row = full.map((v, i) => (i === blank ? null : v));
  return { op: '+', a: 0, b: 0, level: 0, sense: { kind: 'skip', style, stage, answer: full[blank], row, step, dir } };
}

import { randInt, type Rng } from './rng';
import { SENSE_MAX_STAGE, type OpState } from './adaptive';
import type { Progress } from './progress';
import type { DigitPlace, Problem, SenseKind, SenseStyle } from './types';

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

const PLACES: DigitPlace[] = ['hundreds', 'tens', 'ones'];

function shuffle<T>(items: T[], rng: Rng): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * The three choices for "what is this digit worth?": the right worth and two wrong ones, shuffled.
 * Wrong pool: the asked digit at the other places n's length allows, plus each other non-zero digit's
 * plain face, its worth, and its value at the asked place (49, asking the 4: 90); minus the right worth
 * and 0. A repeated digit (11, 22) can leave fewer than two, so the asked digit at the hundreds place is
 * added then. The first wrong value is drawn from the pool members with as many digits as the right
 * worth (when any exist, so size alone never gives the answer away), the second from the rest.
 * rng: two pool draws, then Fisher-Yates.
 */
export function worthChoices(n: number, place: DigitPlace, rng: Rng): number[] {
  const allowed = PLACES.filter(p => PLACE_VALUE[p] <= n);
  const digitAt = (p: DigitPlace) => Math.floor(n / PLACE_VALUE[p]) % 10;
  const d = digitAt(place);
  const right = d * PLACE_VALUE[place];
  const pool = new Set<number>();
  for (const p of allowed) {
    if (p === place) {
      continue;
    }
    pool.add(d * PLACE_VALUE[p]);
    const e = digitAt(p);
    pool.add(e);
    pool.add(e * PLACE_VALUE[p]);
    pool.add(e * PLACE_VALUE[place]);
  }
  pool.delete(right);
  pool.delete(0);
  if (pool.size < 2 && d !== 0) pool.add(d * 100);
  pool.delete(right);
  const rest = [...pool].sort((x, y) => x - y);
  if (rest.length < 2) throw new Error(`Wrong-value pool too small for ${n} at ${place}`);
  const len = (v: number) => String(v).length;
  const same = rest.filter(v => len(v) === len(right));
  const firstFrom = same.length > 0 ? same : rest;
  const first = firstFrom[Math.floor(rng() * firstFrom.length)];
  rest.splice(rest.indexOf(first), 1);
  const second = rest[Math.floor(rng() * rest.length)];
  return shuffle([right, first, second], rng);
}

/**
 * Build a place-value problem. The rng is drawn in this fixed order:
 * stage 1: "multiple of ten?" (< 0.2), then n;
 * stage 2: n (both digits non-zero), the place (tens or ones, 50/50), then worthChoices;
 * stage 3: whether a zero is wanted (50/50), n, the place (uniform over three), then worthChoices.
 */
export function makePlaceProblem(stage: number, rng: Rng): Problem {
  if (!Number.isInteger(stage) || stage < 1 || stage > 3) throw new Error(`No place problem for stage ${stage}`);
  const pick = (xs: number[]) => xs[Math.floor(rng() * xs.length)];
  const range = (lo: number, hi: number, ok: (v: number) => boolean) => {
    const out: number[] = [];
    for (let v = lo; v <= hi; v++) if (ok(v)) out.push(v);
    return out;
  };
  if (stage === 1) {
    const ten = rng() < 0.2;
    const n = pick(range(10, 99, v => (v % 10 === 0) === ten));
    return { op: '+', a: 0, b: 0, level: 0, sense: { kind: 'place', style: 'blocks', stage, answer: n, n } };
  }
  let n: number;
  let place: DigitPlace;
  if (stage === 2) {
    n = pick(range(11, 99, v => !String(v).includes('0')));
    place = rng() < 0.5 ? 'tens' : 'ones';
  } else {
    const zero = rng() < 0.5;
    n = pick(range(100, 999, v => String(v).includes('0') === zero));
    place = PLACES[Math.floor(rng() * 3)];
  }
  const answer = (Math.floor(n / PLACE_VALUE[place]) % 10) * PLACE_VALUE[place];
  const choices = worthChoices(n, place, rng);
  return { op: '+', a: 0, b: 0, level: 0, choices, sense: { kind: 'place', style: 'worth', stage, answer, n, place } };
}

/** The share of all problems that are number sense, split evenly between skip and place. */
export const NUMBER_SHARE = 1 / 6;
/** A mastered kind is drawn this fraction as often. */
export const SENSE_MASTERED_FACTOR = 0.25;

/** Mastered: at the top stage, a full window of 5, mean >= 0.8. */
export function senseMastered(s: OpState): boolean {
  if (s.level !== SENSE_MAX_STAGE || s.window.length !== 5) return false;
  return s.window.reduce((a, b) => a + b, 0) / 5 >= 0.8;
}

/** The draw probability of each kind out of all problems. */
export function senseShares(p: Progress, base: number): { skip: number; place: number } {
  const share = (k: SenseKind) => (base / 2) * (senseMastered(p.numbers[k]) ? SENSE_MASTERED_FACTOR : 1);
  return { skip: share('skip'), place: share('place') };
}

/** Identity for the repeat check: '' for a non-sense problem. */
export function senseKey(p: Problem): string {
  const s = p.sense;
  if (!s) return '';
  if (s.kind === 'skip') return `skip:${s.style}:${(s.row ?? []).map(v => (v === null ? '_' : String(v))).join(',')}`;
  return `place:${s.style}:${s.n}:${s.place ?? ''}`;
}

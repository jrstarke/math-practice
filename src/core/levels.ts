import { answerColumns } from './arith';
import type { Problem } from './types';
import { OPS } from './operations/registry';
import { blockLevelsFor, isTapForm } from './blockTables';
import { SENSE_TARGET_MS, senseMatches } from './sense';
import { DOLLARS_TARGET_MS, dollarsColumns } from './dollars';
import { MONEY_PURSE_TARGET_MS, MONEY_TARGET_MS, moneyMatches } from './money';
import { balanceCOk, numberLevelsFor, shapesFor } from './shapeTables';

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 9;

/** True iff the problem satisfies the rules of its level for its operation (spec §3). */
export function matchesLevel(p: Problem): boolean {
  if (p.money) return moneyMatches(p);
  if (p.sense) return senseMatches(p);
  if (!OPS[p.op].matchesLevel(p)) return false;
  if (p.form !== undefined) return matchesBlockForm(p);
  if (p.choices !== undefined) return false;
  if (p.shape === undefined) return true;
  const stage = p.stage;
  if (stage === undefined || !Number.isInteger(stage) || stage < 1 || stage > 3) return false;
  if (!numberLevelsFor(stage).includes(p.level)) return false;
  if (!shapesFor(p.op, stage).includes(p.shape)) return false;
  return p.shape !== 'balance' || balanceCOk(p.a, p.b, p.c);
}

function matchesBlockForm(p: Problem): boolean {
  if (p.op !== '+' && p.op !== '-') return false;
  if (p.shape !== undefined || p.c !== undefined) return false;
  const stage = p.stage;
  if (stage === undefined || !Number.isInteger(stage) || stage < 1 || stage > 3) return false;
  if (!blockLevelsFor(stage).includes(p.level)) return false;
  if (!isTapForm(p.form)) return p.choices === undefined;
  const r = p.op === '+' ? p.a + p.b : p.a - p.b;
  const ch = p.choices;
  if (!Array.isArray(ch) || ch.length !== 3) return false;
  if (!ch.every(v => Number.isInteger(v) && v >= 0 && v <= 99)) return false;
  return new Set(ch).size === 3 && ch.includes(r);
}

/** Time within which a first-try answer counts as "quick" (spec §4). */
export function targetMs(p: Problem): number {
  if (p.money?.kind === 'dollars') return DOLLARS_TARGET_MS[p.money.mode];
  if (p.money) return p.money.purse ? MONEY_PURSE_TARGET_MS : MONEY_TARGET_MS[p.money.mode];
  if (p.sense) return SENSE_TARGET_MS[p.sense.style];
  return OPS[p.op].targetMs(p);
}

/** A blank shape always draws at least this many answer boxes, so a 10 fits and the box count never gives away the digit count. */
export const BLANK_MIN_BOXES = 2;

/** Maximum length of the answer for this problem. */
export function maxAnswerLength(p: Problem): number {
  if (p.money?.kind === 'dollars') return dollarsColumns(p.money.level);
  if (p.sense || p.money) return answerColumns(p);
  // A blank shape (and a typed block problem) draws BLANK_MIN_BOXES boxes (more if the answer is longer), and that is
  // all she may type.
  if (p.shape !== undefined || p.form === 'blocks-number') return Math.max(BLANK_MIN_BOXES, answerColumns(p));
  return OPS[p.op].maxAnswerLen(p);
}

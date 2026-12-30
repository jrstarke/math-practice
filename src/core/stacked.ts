import { digitsOf } from './arith';
import type { Problem } from './types';

/** Any number times 10 or 100 is a basic fact, so such a factor never makes a problem stack. */
const FACT_FACTORS = new Set([10, 100]);

/**
 * Whether a multiplication or division is drawn stacked (a column with carry boxes, or short division) instead of on
 * one line. It stacks when a factor has two or more digits, unless that factor is 10 or 100. A division stacks exactly
 * when the multiplication it undoes would: `n ÷ d = q` is read as `q × d` (so 42 ÷ 6 and 90 ÷ 9 are facts, 72 ÷ 3 stacks).
 * The rule is on the numbers, not the level, so a later level follows it too.
 */
export function isStacked(p: Problem): boolean {
  if (p.op === '÷' && (p.b <= 0 || !Number.isInteger(p.a / p.b))) return false; // not a whole-number division: no quotient to read
  const factors = p.op === '×' ? [p.a, p.b] : p.op === '÷' ? [p.a / p.b, p.b] : [];
  return factors.some(f => digitsOf(f).length >= 2 && !FACT_FACTORS.has(f));
}

/** The share of stacked divisions shown as a missing factor (`3 × ▢▢ = 516`) instead of the bracket. */
export const FACTOR_SHARE = 1 / 3;

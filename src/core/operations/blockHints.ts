import type { Problem } from '../types';
import type { Step } from './types';
import { answerOf, digitsOf, resultOf } from '../arith';
import { isTapForm } from '../blockTables';

/** "2 tens and 3 ones"; singular for 1, a zero part is omitted. */
function describeGroup(n: number): string {
  const tens = Math.floor(n / 10);
  const ones = n % 10;
  const parts: string[] = [];
  if (tens > 0) parts.push(`${tens} ${tens === 1 ? 'ten' : 'tens'}`);
  if (ones > 0 || tens === 0) parts.push(`${ones} ${ones === 1 ? 'one' : 'ones'}`);
  return parts.join(' and ');
}

const step = (text: string, extra: Partial<Step> = {}): Step =>
  ({ column: null, text, scratch: {}, ghosts: [], ...extra });

/**
 * Hints for a block problem: typed form walks the groups; tap forms dim one wrong choice, never one in `exclude`
 * (already tapped wrong). With every wrong choice excluded there is no hint, only the pass-only answer.
 */
export function solveBlock(p: Problem, exclude: readonly number[] = []): Step[] {
  if (isTapForm(p.form)) {
    const result = resultOf(p);
    const wrong = (p.choices ?? []).find(c => c !== result && !exclude.includes(c));
    const steps: Step[] = [];
    if (wrong !== undefined) {
      steps.push(step(`It is not ${wrong}. Look at the blocks again.`, { dim: wrong }));
    }
    steps.push(step(`The answer is ${result}.`, { passOnly: true, solved: true }));
    return steps;
  }
  const next = p.op === '+' ? 'added' : 'taken away';
  const ghosts = digitsOf(answerOf(p)).map((digit, column) => ({ column, digit }));
  return [
    step(`Start with ${describeGroup(p.a)}.`),
    step(`Next, ${describeGroup(p.b)} ${next}.`),
    step(`The answer is ${answerOf(p)}.`, { ghosts, passOnly: true }),
  ];
}

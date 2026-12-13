import type { Problem } from '../types';
import type { Step } from './types';
import { digitsOf } from '../arith';

const step = (text: string, extra: Partial<Step> = {}): Step =>
  ({ column: null, text, scratch: {}, ghosts: [], ...extra });

const answerGhosts = (answer: number) => digitsOf(answer).map((digit, column) => ({ column, digit }));

const unit = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Hints for a number-sense problem. Hints stop short of the answer; only Pass shows it. */
export function solveSense(p: Problem, exclude: readonly number[] = []): Step[] {
  const s = p.sense!;
  const answer = s.answer;
  if (s.kind === 'skip') {
    const more = s.dir === -1 ? 'less' : 'more';
    const row = s.row ?? [];
    const prev = row[row.indexOf(null) - 1];
    return [
      step(`Each number is ${s.step} ${more} than the one before.`),
      step(`The number before the blank is ${prev}. What is ${s.step} ${more} than ${prev}?`),
      step(`The answer is ${answer}.`, { ghosts: answerGhosts(answer), passOnly: true }),
    ];
  }
  const n = s.n ?? answer;
  if (s.style === 'blocks') {
    const t = Math.floor(n / 10);
    return [
      step(`Count the rods: ${unit(t, 'ten', 'tens')}.`),
      step(`Now the squares: ${unit(t, 'ten', 'tens')} and ${unit(n % 10, 'one', 'ones')}.`),
      step(`The answer is ${n}.`, { ghosts: answerGhosts(n), passOnly: true }),
    ];
  }
  const place = s.place ?? 'ones';
  const d = place === 'hundreds' ? Math.floor(n / 100) : place === 'tens' ? Math.floor(n / 10) % 10 : n % 10;
  const first = place === 'ones' || d === 0
    ? `The ${d} is in the ${place} place. How many ${place} is that?`
    : `The ${d} is in the ${place} place. What is one ${place === 'tens' ? 'ten' : 'hundred'} worth?`;
  const steps = [step(first)];
  const wrong = exclude.length > 0 ? undefined : (p.choices ?? []).find(c => c !== answer);
  if (wrong !== undefined) steps.push(step(`It is not ${wrong}.`, { dim: wrong }));
  steps.push(step(`The answer is ${answer}.`, { passOnly: true, solved: true }));
  return steps;
}

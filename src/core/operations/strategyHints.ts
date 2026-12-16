import type { Problem } from '../types';
import type { FrameCell, FrameState, Step } from './types';
import { answerOf, digitsOf } from '../arith';

const MINUS = '−';

/** One 10-cell frame from runs of [kind, count], padded with 'empty'. */
function frame(...runs: Array<[FrameCell, number]>): FrameCell[] {
  const cells = runs.flatMap(([k, n]) => Array<FrameCell>(n).fill(k));
  while (cells.length < 10) cells.push('empty');
  return cells;
}

/** Runs laid across two frames (up to 20 cells), filling the first frame first. */
function twoFrames(...runs: Array<[FrameCell, number]>): FrameCell[][] {
  const cells = runs.flatMap(([k, n]) => Array<FrameCell>(n).fill(k));
  while (cells.length < 20) cells.push('empty');
  return [cells.slice(0, 10), cells.slice(10)];
}

const fs = (...frames: FrameCell[][]): FrameState => ({ frames });

function hint(text: string, state: FrameState): Step {
  return { column: null, text, scratch: {}, ghosts: [], frame: state };
}

function strategySteps(p: Problem): Step[] {
  const { a, b } = p;
  if (p.op === '+') {
    const big = Math.max(a, b), small = Math.min(a, b);
    if (a + b <= 10) {
      if (a === b) {
        const f = fs(frame(['a', a], ['b', a]));
        return [hint(`${a} + ${a} is a double: two groups of ${a}.`, f), hint(`What is double ${a}? Count them all.`, f)];
      }
      return [
        hint(`Start at the bigger number, ${big}. Then count on ${small} more.`, fs(frame(['a', big]))),
        hint(`Count on ${small} more from ${big}. Say each number as you go!`, fs(frame(['a', big], ['b', small]))),
      ];
    }
    if (Math.abs(a - b) <= 1) {
      const lo = small, hi = big;
      return [
        a === b
          ? hint(`${a} + ${b} is a double: two groups of ${a}.`, fs(...twoFrames(['a', lo], ['b', lo])))
          : hint(`${a} + ${b} is almost a double: what is ${lo} + ${lo}?`, fs(...twoFrames(['a', lo], ['b', lo]))),
        a === b
          ? hint(`What is double ${lo}? Count them all.`, fs(...twoFrames(['a', lo], ['b', lo])))
          : hint(`${lo} + ${lo} = ${2 * lo}, and ${hi} is 1 more than ${lo}. So add 1 more.`, fs(...twoFrames(['a', lo], ['b', lo + 1]))),
      ];
    }
    const need = 10 - big, left = small - need;
    const full = fs(frame(['a', big], ['b', need]), frame(['b', left], ['gone', need]));
    return [
      hint(`Start with ${big}. How many more make 10?`, fs(frame(['a', big]), frame(['b', small]))),
      hint(`${big} needs ${need} more to make 10. Take ${need} from the ${small}.`, full),
      hint(`${big} + ${need} = 10, and ${left} is left over. What is 10 + ${left}?`, full),
    ];
  }
  if (a <= 10) {
    if (a === b) {
      return [
        hint(`You have ${a} and take away ${a}. How many are left?`, fs(frame(['a', a]))),
        hint('Take them all away: every one is crossed out.', fs(frame(['gone', a]))),
      ];
    }
    return [
      hint(`Think of it as adding: what do I add to ${b} to get ${a}?`, fs(frame(['a', b]))),
      hint(`Start at ${b} and count up to ${a}. How many steps did you take?`, fs(frame(['a', b], ['ring', a - b]))),
    ];
  }
  const t = a - 10, left = b - t;
  const ten = frame(['a', 10]);
  const last = fs(frame(['gone', left], ['a', 10 - left]));
  return [
    hint(`Go down to 10 first: take away ${t}.`, fs(ten, frame(['gone', t]))),
    hint(`${a} ${MINUS} ${t} = 10. You still have ${left} more to take away.`, fs(ten)),
    hint(`10 ${MINUS} ${left} = ?`, last),
  ];
}

/** Mental-strategy hints for the add/subtract fact levels (1-2); the last step is Pass only. */
export function solveStrategy(p: Problem): Step[] {
  const hints = strategySteps(p);
  const ans = answerOf(p);
  const ghosts = digitsOf(ans).map((digit, column) => ({ column, digit }));
  const text = `${p.a} ${p.op === '-' ? MINUS : '+'} ${p.b} = ${ans}.`;
  return [...hints, { column: null, text, scratch: {}, ghosts, frame: hints[hints.length - 1].frame, passOnly: true }];
}

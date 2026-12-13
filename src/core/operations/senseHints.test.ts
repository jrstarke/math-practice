import type { Problem, Sense } from '../types';
import { digitsOf } from '../arith';
import { solve, hintLimit } from '../solver';

const mk = (sense: Sense): Problem => ({ op: '+', a: 0, b: 0, level: 0, sense });
const skip = (row: (number | null)[], step: number, dir: 1 | -1, answer: number, style: 'next' | 'gap' = 'next') =>
  mk({ kind: 'skip', style, stage: 1, answer, row, step, dir });
const blocks = (n: number) => mk({ kind: 'place', style: 'blocks', stage: 1, answer: n, n });
const worth = (n: number, place: 'hundreds' | 'tens' | 'ones', answer: number, choices: number[]) =>
  ({ ...mk({ kind: 'place', style: 'worth', stage: 2, answer, n, place }), choices });

function common(p: Problem, answer: number) {
  const s = solve(p);
  const last = s[s.length - 1];
  expect(last.passOnly).toBe(true);
  expect(last.text).toBe(`The answer is ${answer}.`);
  expect(s.filter(x => x.passOnly)).toHaveLength(1);
  for (const h of s.slice(0, -1)) { expect(h.ghosts).toEqual([]); expect(h.solved).toBeUndefined(); expect(h.column).toBeNull(); }
  return s;
}

test('skip next up', () => {
  const p = skip([10, 15, 20, 25, null], 5, 1, 30);
  const s = common(p, 30);
  expect(s).toHaveLength(3);
  expect(s[0].text).toBe('Each number is 5 more than the one before.');
  expect(s[1].text).toBe('The number before the blank is 25. What is 5 more than 25?');
  expect(s[2].ghosts).toEqual(digitsOf(30).map((digit, column) => ({ column, digit })));
  expect(hintLimit(s)).toBe(2);
});

test('skip next down', () => {
  const s = common(skip([50, 40, 30, 20, null], 10, -1, 10), 10);
  expect(s[0].text).toBe('Each number is 10 less than the one before.');
  expect(s[1].text).toBe('The number before the blank is 20. What is 10 less than 20?');
});

test('skip gap', () => {
  const s = common(skip([12, 14, null, 18, 20], 2, 1, 16, 'gap'), 16);
  expect(s[1].text).toBe('The number before the blank is 14. What is 2 more than 14?');
  expect(hintLimit(s)).toBe(2);
});

test('blocks wording', () => {
  const t = (n: number) => common(blocks(n), n).slice(0, 2).map(x => x.text);
  expect(t(47)).toEqual(['Count the rods: 4 tens.', 'Now the squares: 4 tens and 7 ones.']);
  expect(t(31)[1]).toBe('Now the squares: 3 tens and 1 one.');
  expect(t(40)[1]).toBe('Now the squares: 4 tens and 0 ones.');
  expect(t(10)).toEqual(['Count the rods: 1 ten.', 'Now the squares: 1 ten and 0 ones.']);
  expect(hintLimit(solve(blocks(47)))).toBe(2);
  expect(solve(blocks(47))[2].ghosts).toEqual([{ column: 0, digit: 7 }, { column: 1, digit: 4 }]);
});

test('worth hints', () => {
  const a = worth(49, 'tens', 40, [4, 40, 9]);
  const s = common(a, 40);
  expect(s).toHaveLength(3);
  expect(s[0].text).toBe('The 4 is in the tens place. What is one ten worth?');
  expect(s[0].dim).toBeUndefined();
  expect(s[1].text).toBe('It is not 4.');
  expect(s[1].dim).toBe(4);
  expect(s[2].solved).toBe(true);
  expect(hintLimit(s)).toBe(2);
  expect(solve(worth(49, 'ones', 9, [9, 4, 40]))[0].text).toBe('The 9 is in the ones place. How many ones is that?');
  expect(solve(worth(305, 'hundreds', 300, [300, 3, 30]))[0].text).toBe('The 3 is in the hundreds place. What is one hundred worth?');
});

test('worth hint 1 for an asked 0 does not nudge toward 10', () => {
  expect(solve(worth(305, 'tens', 0, [0, 3, 30]))[0].text).toBe('The 0 is in the tens place. How many tens is that?');
  expect(solve(worth(350, 'ones', 0, [0, 3, 30]))[0].text).toBe('The 0 is in the ones place. How many ones is that?');
  expect(solve(worth(30, 'ones', 0, [0, 3, 30]))[0].text).toBe('The 0 is in the ones place. How many ones is that?');
});

test('worth after a wrong tap: no dim, one hint', () => {
  const p = worth(49, 'tens', 40, [4, 40, 9]);
  const s = solve(p, [4]);
  expect(s.some(x => x.dim !== undefined)).toBe(false);
  expect(hintLimit(s)).toBe(1);
  expect(s[s.length - 1].solved).toBe(true);
});

test('dim is a wrong choice', () => {
  const p = worth(49, 'tens', 40, [40, 4, 9]);
  const d = solve(p).find(x => x.dim !== undefined)!.dim!;
  expect(d).not.toBe(40);
  expect(p.choices).toContain(d);
});

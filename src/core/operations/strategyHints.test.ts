import { solveStrategy } from './strategyHints';
import { solve } from '../solver';
import { answerOf } from '../arith';
import type { Problem } from '../types';
import type { FrameCell } from './types';

const P = (op: '+' | '-', a: number, b: number, level: number): Problem => ({ op, a, b, level });
const texts = (p: Problem) => solveStrategy(p).map(s => s.text);
const count = (cells: FrameCell[], k: FrameCell) => cells.filter(c => c === k).length;

test('make 10: 8 + 5', () => {
  const s = solveStrategy(P('+', 8, 5, 2));
  expect(s.map(x => x.text).slice(0, 3)).toEqual([
    'Start with 8. How many more make 10?',
    '8 needs 2 more to make 10. Take 2 from the 5.',
    '8 + 2 = 10, and 3 is left over. What is 10 + 3?',
  ]);
  expect(s).toHaveLength(4);
  expect(s[3].passOnly).toBe(true);
  expect(s[3].text).toBe('8 + 5 = 13.');
  expect(s[3].ghosts).toEqual([{ column: 0, digit: 3 }, { column: 1, digit: 1 }]);
  const f1 = s[1].frame!.frames;
  expect(count(f1[0], 'a')).toBe(8);
  expect(count(f1[0], 'b')).toBe(2);
  expect(count(f1[1], 'b')).toBe(3);
  expect(count(f1[1], 'gone')).toBe(2);
  expect(s[3].frame).toEqual(s[2].frame);
});

test('near double 6 + 7 and double 6 + 6', () => {
  const s = solveStrategy(P('+', 6, 7, 2));
  expect(s[0].text).toBe('6 + 7 is almost a double: what is 6 + 6?');
  expect(s[1].text).toBe('6 + 6 = 12, and 7 is 1 more than 6. So add 1 more.');
  expect(s).toHaveLength(3);
  const d = solveStrategy(P('+', 6, 6, 2));
  expect(d[0].text).toBe('6 + 6 is a double: two groups of 6.');
  expect(d[1].text).toBe('What is double 6? Count them all.');
  for (const [x, y, t] of [[9, 9, '9 + 9 is a double: two groups of 9.'], [5, 6, '5 + 6 is almost a double: what is 5 + 5?'], [9, 8, '9 + 8 is almost a double: what is 8 + 8?']] as const)
    expect(solveStrategy(P('+', x, y, 2))[0].text).toBe(t);
  const all = (st: typeof s, i: number, k: FrameCell) => st[i].frame!.frames.reduce((n, f) => n + count(f, k), 0);
  expect(all(s, 0, 'b')).toBe(6);
  expect(all(s, 1, 'b')).toBe(7);
});

test('doubles and count on', () => {
  expect(texts(P('+', 4, 4, 1)).slice(0, 2)).toEqual(['4 + 4 is a double: two groups of 4.', 'What is double 4? Count them all.']);
  expect(texts(P('+', 3, 4, 1)).slice(0, 2)).toEqual([
    'Start at the bigger number, 4. Then count on 3 more.',
    'Count on 3 more from 4. Say each number as you go!',
  ]);
  const s = solveStrategy(P('+', 3, 4, 1));
  expect(count(s[0].frame!.frames[0], 'a')).toBe(4);
  expect(count(s[1].frame!.frames[0], 'b')).toBe(3);
});

test('subtract a - a: take them all away (no ring cells, no leak of 0)', () => {
  const s = solveStrategy(P('-', 5, 5, 1));
  expect(s.map(x => x.text)).toEqual([
    'You have 5 and take away 5. How many are left?',
    'Take them all away: every one is crossed out.',
    '5 − 5 = 0.',
  ]);
  expect(count(s[0].frame!.frames[0], 'a')).toBe(5);
  expect(count(s[1].frame!.frames[0], 'gone')).toBe(5);
  expect(count(s[1].frame!.frames[0], 'empty')).toBe(5);
  expect(count(s[1].frame!.frames[0], 'ring')).toBe(0);
  expect(s[2].passOnly).toBe(true);
  expect(s[2].ghosts).toEqual([{ column: 0, digit: 0 }]);
});

test('subtract', () => {
  expect(texts(P('-', 9, 4, 1)).slice(0, 2)).toEqual([
    'Think of it as adding: what do I add to 4 to get 9?',
    'Start at 4 and count up to 9. How many steps did you take?',
  ]);
  const s = solveStrategy(P('-', 9, 4, 1));
  expect(count(s[1].frame!.frames[0], 'ring')).toBe(5);
  expect(s[2].text).toBe('9 − 4 = 5.');
  expect(texts(P('-', 13, 6, 2)).slice(0, 3)).toEqual([
    'Go down to 10 first: take away 3.',
    '13 − 3 = 10. You still have 3 more to take away.',
    '10 − 3 = ?',
  ]);
  const t = solveStrategy(P('-', 13, 6, 2));
  expect(t).toHaveLength(4);
  expect(t[0].frame!.frames).toHaveLength(2);
  expect(count(t[0].frame!.frames[0], 'a')).toBe(10);
  expect(count(t[0].frame!.frames[1], 'gone')).toBe(3);
  expect(t[1].frame!.frames).toHaveLength(1);
  expect(count(t[2].frame!.frames[0], 'gone')).toBe(3);
  expect(count(t[2].frame!.frames[0], 'a')).toBe(7);
  expect(t[3].frame).toEqual(t[2].frame);
  expect(t[3].text).toBe('13 − 6 = 7.');
});

function allFacts(): Problem[] {
  const out: Problem[] = [];
  for (let a = 1; a <= 9; a++) for (let b = 1; b <= 10 - a; b++) out.push(P('+', a, b, 1));
  for (let a = 2; a <= 9; a++) for (let b = 11 - a; b <= 9; b++) out.push(P('+', a, b, 2));
  for (let a = 1; a <= 10; a++) for (let b = 1; b <= Math.min(9, a); b++) out.push(P('-', a, b, 1));
  for (let a = 11; a <= 18; a++) for (let b = a - 9; b <= 9; b++) out.push(P('-', a, b, 2));
  return out;
}

test('every generator fact yields a valid strategy', () => {
  const facts = allFacts();
  expect(facts.length).toBe(45 + 36 + 54 + 36);
  const kinds: FrameCell[] = ['a', 'b', 'ring', 'gone', 'empty'];
  for (const p of facts) {
    const steps = solveStrategy(p);
    expect(solve(p)).toEqual(steps);
    expect(steps.length).toBeGreaterThanOrEqual(3);
    steps.slice(0, -1).forEach(s => {
      expect(s.ghosts).toEqual([]);
      expect(s.passOnly).toBeFalsy();
    });
    const last = steps[steps.length - 1];
    expect(last.passOnly).toBe(true);
    expect(Number(last.ghosts.map(g => g.digit).reverse().join(''))).toBe(answerOf(p));
    steps.forEach(s => {
      expect(s.text).not.toMatch(/NaN|undefined|-\d/);
      expect(s.frame).toBeDefined();
      for (const f of s.frame!.frames) {
        expect(f).toHaveLength(10);
        f.forEach(c => expect(kinds).toContain(c));
      }
    });
    steps.slice(0, -1).forEach(s => expect(s.text).not.toContain(String(answerOf(p)) + '.'));
  }
});

test('levels 3+ and shapes unchanged', () => {
  const s = solve(P('+', 47, 38, 6));
  expect(s[0].text).toBe("Start with the ones: what's 7 + 8?");
  expect(s.every(x => !x.frame)).toBe(true);
});

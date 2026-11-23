import { answerOf, digitsOf, resultOf } from '../arith';
import { makeBlockProblem, isTapForm } from '../blocks';
import { mulberry32 } from '../rng';
import { solve, hintLimit, revealState } from '../solver';

const BAD = /=|altogether|in all|left|makes|equals/i;

function problems() {
  const out = [];
  const rng = mulberry32(7);
  for (const op of ['+', '-'] as const)
    for (let stage = 1; stage <= 3; stage++)
      for (let i = 0; i < 60; i++) out.push(makeBlockProblem(op, stage, 12, rng));
  return out;
}

test('blocks-number: two one-group hints then a pass-only answer', () => {
  let n = 0;
  for (const p of problems().filter(q => !isTapForm(q.form))) {
    n++;
    const s = solve(p);
    expect(s).toHaveLength(3);
    expect(s[0].text).toMatch(/^Start with \d+ (tens?|ones?)( and \d+ (tens?|ones?))?\.$/);
    expect(s[1].text).toMatch(p.op === '+' ? /added/ : /taken away/);
    for (const h of s.slice(0, 2)) { expect(h.text).not.toMatch(BAD); expect(h.passOnly).toBeFalsy(); }
    expect(s[2].passOnly).toBe(true);
    expect(s[2].ghosts.map(g => g.digit)).toEqual(digitsOf(answerOf(p)));
    expect(hintLimit(s)).toBe(2);
  }
  expect(n).toBeGreaterThan(0);
});

test('group wording', () => {
  const s = solve({ op: '+', a: 21, b: 30, level: 1, form: 'blocks-number' } as never);
  expect(s[0].text).toBe('Start with 2 tens and 1 one.');
  expect(s[1].text).toContain('3 tens');
});

test('tap forms: one dim hint, then solved', () => {
  let n = 0;
  for (const p of problems().filter(q => isTapForm(q.form))) {
    n++;
    const s = solve(p);
    expect(s).toHaveLength(2);
    expect(p.choices).toContain(s[0].dim);
    expect(s[0].dim).not.toBe(resultOf(p));
    expect(s[0].passOnly).toBeFalsy();
    expect(s[1].passOnly).toBe(true);
    expect(s[1].solved).toBe(true);
    expect(s[1].ghosts).toEqual([]);
    expect(hintLimit(s)).toBe(1);
  }
  expect(n).toBeGreaterThan(0);
});

test('revealState merges dim and solved', () => {
  const p = problems().find(q => isTapForm(q.form))!;
  const s = solve(p);
  expect(revealState(s, 0)).toMatchObject({ dimmed: [], solved: false });
  expect(revealState(s, 1)).toMatchObject({ dimmed: [s[0].dim], solved: false });
  expect(revealState(s, 2)).toMatchObject({ dimmed: [s[0].dim], solved: true });
});

test('tap forms: after any wrong tap there is no dim hint (it would leave only the right picture), only the pass-only answer', () => {
  let n = 0;
  for (const p of problems().filter(q => isTapForm(q.form))) {
    n++;
    const result = resultOf(p);
    const [w1, w2] = p.choices!.filter(c => c !== result);
    for (const one of [solve(p, [w1]), solve(p, [w2])]) {
      expect(one.some(s => s.dim !== undefined)).toBe(false);
      expect(one).toHaveLength(1);
      expect(one[0].solved).toBe(true);
      expect(one[0].passOnly).toBe(true);
      expect(hintLimit(one)).toBe(0);
    }
    const both = solve(p, [w1, w2]);
    expect(both.some(s => s.dim !== undefined)).toBe(false);
    expect(both).toHaveLength(1);
    expect(both[0].solved).toBe(true);
    expect(hintLimit(both)).toBe(0);
  }
  expect(n).toBeGreaterThan(0);
});

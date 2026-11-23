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

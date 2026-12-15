// @vitest-environment jsdom
import { defaultProgress } from '../core/progress';
import { ACTION_GUARD_MS } from './app';
import { setup } from './testUtil';

const bubble = (s: ReturnType<typeof setup>) => s.q('[data-role="bubble"]')!.textContent;
const ghostNumber = (s: ReturnType<typeof setup>) =>
  +[...s.root.querySelectorAll<HTMLElement>('[data-ghost]')]
    .sort((x, y) => +y.dataset.ghost! - +x.dataset.ghost!)
    .map(g => g.textContent).join('');

const level6 = { level: 6, window: [], calibrationLeft: 10 };

test('each hint tap reveals one step and the button disables at the end', () => {
  // Level 6 keeps the column walk (highlighted column, ghost answer on the last hint).
  const s = setup(1, {}, { ...defaultProgress(), addition: level6, subtraction: level6 });
  s.tap('[data-action="hint"]');
  const first = bubble(s);
  expect(first).toBeTruthy();
  expect(s.root.querySelector('.highlight')).not.toBeNull();
  s.tap('[data-action="hint"]');
  expect(bubble(s)).not.toBe(first);
  for (let i = 0; i < 20; i++) s.tap('[data-action="hint"]');
  const btn = s.q('[data-action="hint"]') as HTMLButtonElement;
  expect(btn.disabled).toBe(true);
  expect(btn.textContent).toContain("That's every hint!");
  expect(ghostNumber(s)).toBe(s.correctAnswer());
});

test('a fact hint draws ten-frames and stops one step short of the answer', () => {
  const level2 = { level: 2, window: [], calibrationLeft: 10 };
  const s = setup(1, {}, { ...defaultProgress(), addition: level2 });
  expect(s.q('[data-shape]')).toBeNull(); // a plain fact, not a shape problem
  expect(s.q('.block-problem')).toBeNull();
  s.tap('[data-action="hint"]');
  const frames = s.root.querySelectorAll('.picture.frames .frame');
  expect(frames.length).toBeGreaterThan(0);
  for (const f of frames) expect(f.querySelectorAll('.cell')).toHaveLength(10);
  for (let i = 0; i < 20; i++) s.tap('[data-action="hint"]');
  const btn = s.q('[data-action="hint"]') as HTMLButtonElement;
  expect(btn.disabled).toBe(true);
  expect(btn.textContent).toContain("That's every hint!");
  expect(s.root.querySelectorAll('[data-ghost]')).toHaveLength(0);
  expect(s.root.querySelector('.picture.frames')).not.toBeNull();
  const ans = s.correctAnswer();
  s.tap('[data-action="pass"]');
  s.advance(1500 * 20);
  expect(ghostNumber(s)).toBe(ans);
});

test('a fact with ten-frame hints keeps room for them from the start (data-frames); a column-hint problem does not', () => {
  const level2 = { level: 2, window: [], calibrationLeft: 10 };
  const fact = setup(1, {}, { ...defaultProgress(), addition: level2 });
  const area = (s: ReturnType<typeof setup>) => s.q('[data-role="problem-area"]')!;
  expect(fact.q('[data-shape]')).toBeNull();
  expect(area(fact).hasAttribute('data-frames')).toBe(true); // before any hint, so the problem never resizes
  fact.tap('[data-action="hint"]');
  expect(area(fact).hasAttribute('data-frames')).toBe(true);
  const column = setup(1, {}, { ...defaultProgress(), addition: level6, subtraction: level6 });
  expect(area(column).hasAttribute('data-frames')).toBe(false);
});

test('hint scratch values appear in the scratch boxes', () => {
  // Level 6 always carries (addition) or borrows (subtraction), so hints fill a scratch box.
  const s = setup(1, {}, { ...defaultProgress(), addition: level6, subtraction: level6 });
  for (let i = 0; i < 20; i++) s.tap('[data-action="hint"]');
  const filled = [...s.root.querySelectorAll('[data-scratch]')].filter(b => b.textContent !== '');
  expect(filled.length).toBeGreaterThan(0);
});

test('answer after hints breaks the streak', () => {
  const s = setup();
  s.tap('[data-action="hint"]');
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  expect(s.saved[0].streak).toBe(0);
});

test('hints reset on the next problem', () => {
  const s = setup();
  s.tap('[data-action="hint"]');
  s.typeAnswer(s.correctAnswer());
  s.tap('[data-key="submit"]');
  s.advance(1000);
  expect(bubble(s)).toBe('');
  expect(s.root.querySelectorAll('[data-ghost]')).toHaveLength(0);
  expect((s.q('[data-action="hint"]') as HTMLButtonElement).disabled).toBe(false);
});

test('pass records once, auto-plays to full ghost answer, then Next advances', () => {
  const s = setup();
  const ans = s.correctAnswer();
  const first = s.current();
  s.tap('[data-action="pass"]');
  expect(s.saved).toHaveLength(1);
  expect(s.saved[0].streak).toBe(0);
  expect(s.q('[data-action="next"]')).toBeNull();
  s.advance(1500 * 20);
  expect(ghostNumber(s)).toBe(ans);
  s.tap('[data-action="next"]');
  expect(s.current()).not.toEqual(first);
  expect(s.q('[data-action="next"]')).toBeNull();
});

test('keys and hint are ignored during and after pass', () => {
  const s = setup();
  s.tap('[data-action="pass"]');
  s.tap('[data-key="3"]');
  s.tap('[data-key="submit"]');
  s.tap('[data-action="pass"]');
  s.tap('[data-action="hint"]');
  expect(s.answerText()).toBe('');
  expect(s.saved).toHaveLength(1);
  s.advance(1500 * 20);
  s.tap('[data-key="3"]');
  expect(s.answerText()).toBe('');
  expect(s.saved).toHaveLength(1);
});

test('tapping the bubble during pass skips ahead', () => {
  const s = setup();
  s.tap('[data-action="pass"]');
  const before = bubble(s);
  s.tap('[data-role="bubble"]');
  expect(bubble(s)).not.toBe(before);
});

test('pass continues from hints already shown', () => {
  const s = setup(1, {}, { ...defaultProgress(), addition: { level: 6, window: [], calibrationLeft: 10 } }); // several steps to split
  s.tap('[data-action="hint"]');
  s.tap('[data-action="hint"]');
  const shown = bubble(s);
  s.tap('[data-action="pass"]');
  expect(bubble(s)).not.toBe(shown); // first pass step is the 3rd step
});

test('a fast second tap after Next does not hit Hint/Pass on the new problem', () => {
  const s = setup();
  s.tap('[data-action="pass"]');
  s.advance(1500 * 20);
  s.tap('[data-action="next"]');
  s.tap('[data-action="pass"]');
  s.tap('[data-action="hint"]');
  expect(s.saved).toHaveLength(1);
  expect(bubble(s)).toBe('');
  s.advance(ACTION_GUARD_MS);
  s.tap('[data-action="pass"]');
  expect(s.saved).toHaveLength(2);
});

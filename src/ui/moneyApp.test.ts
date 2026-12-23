// @vitest-environment jsdom
import { defaultProgress, type Progress } from '../core/progress';
import { greedyCoins, MONEY_TABLE_MAX } from '../core/money';
import { ADVANCE_MS } from './app';
import { setup } from './testUtil';

type S = ReturnType<typeof setup>;

const calibrated = (level: number): Progress => ({ ...defaultProgress(), money: { level, window: [], calibrationLeft: 0 } });
/** The first seed whose first problem is a coin problem of the wanted mode. */
function coin(mode: 'build' | 'count', level = 3): S {
  for (let seed = 1; seed < 400; seed++) {
    const s = setup(seed, { moneyShare: 1 }, calibrated(level));
    if (s.q(`.money-problem[data-mode="${mode}"]`)) return s;
    s.app.destroy();
  }
  throw new Error(`no seed gave a ${mode} problem`);
}
const target = (s: S) => Number(s.q('.money-problem')!.dataset.answer);
const level = (s: S) => Number(s.q('.money-problem')!.dataset.level);
const tray = (s: S, v: number) => s.tap(`[data-role="tray-coin"][data-value="${v}"]`);
const onTable = (s: S) => [...s.root.querySelectorAll<HTMLElement>('[data-role="table-coin"]')].map(c => Number(c.dataset.value));
const check = (s: S) => s.tap('[data-action="check"]');
const hint = (s: S) => { s.advance(500); s.tap('[data-action="hint"]'); };
const bubble = (s: S) => s.q('[data-role="bubble"]')!.textContent!;
const fill = (s: S, coins: number[]) => coins.forEach(c => tray(s, c));

test('a build problem shows the tray (one button per coin of its level), Check, and no pad', () => {
  const s = coin('build', 1);
  expect([...s.root.querySelectorAll<HTMLElement>('[data-role="tray-coin"]')].map(c => Number(c.dataset.value))).toEqual([1, 5, 10]);
  expect(s.q('[data-action="check"]')).not.toBeNull();
  expect((s.q('.pad') as HTMLElement).hidden).toBe(true);
  expect(s.q('[data-role="answer"]')).toBeNull();
});

test('a count problem uses the number pad and no tray or Check', () => {
  const s = coin('count');
  expect((s.q('.pad') as HTMLElement).hidden).toBe(false);
  expect(s.q('[data-role="tray-coin"]')).toBeNull();
  expect(s.q('[data-action="check"]')).toBeNull();
  expect(s.root.querySelectorAll('.money-problem .coin').length).toBeGreaterThanOrEqual(3);
});

test('a count problem is answered by typing the total', () => {
  const s = coin('count');
  s.typeAnswer(target(s));
  s.tap('[data-key="submit"]');
  expect(s.saved).toHaveLength(1);
  expect(s.saved[0].streak).toBe(1);
});

test('tray taps put coins on the table in order; a table coin comes off when tapped; no total is shown', () => {
  const s = coin('build');
  fill(s, [25, 10, 5]);
  expect(onTable(s)).toEqual([25, 10, 5]);
  s.tap('[data-role="table-coin"][data-index="1"]');
  expect(onTable(s)).toEqual([25, 5]);
  expect(s.q('.money-problem')!.textContent).not.toMatch(/\d+\s*¢\s*so far|total/i);
});

test('Check on an empty table does nothing: not a wrong answer, no message', () => {
  const s = coin('build');
  check(s);
  expect(s.q('[data-role="message"]')!.textContent).toBe('');
  expect(s.saved).toHaveLength(0);
  fill(s, greedyCoins(target(s), level(s)));
  check(s);
  expect(s.saved).toHaveLength(1);
  expect(s.saved[0].streak).toBe(1); // clean: the empty Check was not a wrong answer
});

test('an odd combination that makes the target is right', () => {
  const s = coin('build');
  const t = target(s);
  const odd = Array(Math.floor(t / 5)).fill(5).concat(Array(t % 5).fill(1));
  expect(odd.length).toBeLessThanOrEqual(MONEY_TABLE_MAX);
  fill(s, odd);
  check(s);
  expect(s.saved).toHaveLength(1);
  expect(s.saved[0].total).toBe(1);
});

test('a wrong total says try again and keeps her coins; a later right total finishes', () => {
  const s = coin('build');
  fill(s, [1]);
  check(s);
  expect(s.q('[data-role="message"]')!.textContent + (s.q('[data-role="bubble"]')?.textContent ?? '')).toMatch(/try again/i);
  expect(s.saved).toHaveLength(0);
  expect(onTable(s)).toEqual([1]);
  s.tap('[data-role="table-coin"][data-index="0"]');
  fill(s, greedyCoins(target(s), level(s)));
  check(s);
  expect(s.saved).toHaveLength(1);
});

test('the table holds at most 20 coins', () => {
  const s = coin('build');
  for (let i = 0; i < 25; i++) tray(s, 1);
  expect(onTable(s)).toHaveLength(MONEY_TABLE_MAX);
});

test('Pass fills the table with one valid way and ends passed; Next starts empty', () => {
  const s = coin('build');
  fill(s, [1]);
  s.advance(500);
  s.tap('[data-action="pass"]');
  s.advance(5000);
  expect(onTable(s)).toEqual(greedyCoins(target(s), level(s)));
  s.tap('[data-action="next"]');
  s.advance(ADVANCE_MS);
  expect(onTable(s)).toEqual([]);
});

test('her coins survive a re-render (a hint) and a resize', () => {
  const s = coin('build');
  fill(s, [10, 5]);
  hint(s);
  window.dispatchEvent(new Event('resize'));
  expect(onTable(s)).toEqual([10, 5]);
});

test('Pass on a build problem never shows hint text about the old table; it goes straight to one way', () => {
  const s = coin('build');
  s.advance(500);
  s.tap('[data-action="pass"]');
  expect(bubble(s)).not.toMatch(/Not enough yet|Try adding|Too much/);
  s.advance(5000);
  expect(bubble(s)).toMatch(/^One way: /);
});

test('Pass after a hint also ends on one way, not the stale hint', () => {
  const s = coin('build');
  hint(s);
  fill(s, [1, 1]);
  s.advance(500);
  s.tap('[data-action="pass"]');
  expect(bubble(s)).not.toMatch(/Not enough yet|Try adding|Too much|Try taking/);
  s.advance(5000);
  expect(bubble(s)).toMatch(/^One way: /);
});

const hintBtn = (s: S) => s.q('[data-action="hint"]') as HTMLButtonElement;

test('Hint says not enough on an empty table; a change dismisses it', () => {
  const s = coin('build');
  hint(s);
  expect(bubble(s)).toBe('Not enough yet.');
  tray(s, 1);
  expect(bubble(s)).toBe('');
});

test('Hint after any change is a fresh too much / not enough for the table as it is, as often as she asks', () => {
  const s = coin('build');
  hint(s);
  fill(s, Array(8).fill(25));
  hint(s);
  expect(bubble(s)).toBe('Too much. Take a coin off.');
  while (onTable(s).length) s.tap('[data-role="table-coin"][data-index="0"]');
  hint(s);
  expect(bubble(s)).toBe('Not enough yet.');
  tray(s, 1);
  hint(s);
  expect(bubble(s)).toBe('Not enough yet.');
});

test('a second Hint with no change names a coin to try when under, or one to take off when over', () => {
  const under = coin('build');
  hint(under);
  hint(under);
  expect(bubble(under)).toMatch(/^Try adding a (quarter|dime|nickel|penny) \(\d+¢\)\.$/);
  const over = coin('build');
  fill(over, Array(8).fill(25));
  hint(over);
  hint(over);
  expect(bubble(over)).toMatch(/^Try taking off the biggest coin\./);
});

test('after the coin to try the hint is spent until the table changes, and a change brings it back', () => {
  const s = coin('build');
  hint(s);
  hint(s);
  expect(hintBtn(s).disabled).toBe(true);
  tray(s, 1);
  expect(hintBtn(s).disabled).toBe(false);
  hint(s);
  expect(bubble(s)).toBe('Not enough yet.');
});

test('a hint used earlier still counts after a change dismisses it', () => {
  const s = coin('build');
  hint(s);
  fill(s, greedyCoins(target(s), level(s)));
  check(s);
  expect(s.saved.at(-1)!.money.window).toEqual([0.2]); // scored as a hinted problem, not a clean one
});

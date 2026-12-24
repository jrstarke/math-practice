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

// ---- Level 4: the purse ----
import { canReach } from '../core/purse';
import type { Purse } from '../core/types';

/** The first seed whose first problem is a level-4 build problem (a purse). */
function purseGame(): S {
  for (let seed = 1; seed < 600; seed++) {
    const s = setup(seed, { moneyShare: 1 }, calibrated(4));
    if (s.q('.money-problem[data-mode="build"][data-level="4"]')) return s;
    s.app.destroy();
  }
  throw new Error('no seed gave a level-4 build problem');
}
const stackOf = (s: S, v: number) => Number(s.q(`[data-role="tray-coin"][data-value="${v}"] [data-role="stack"]`)!.textContent!.replace('×', ''));
const purseOf = (s: S): Purse => ({ 1: stackOf(s, 1), 5: stackOf(s, 5), 10: stackOf(s, 10), 25: stackOf(s, 25) });
const total = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

test('a tray tap moves a coin from its stack to the table, and a table tap puts it back', () => {
  const s = purseGame();
  const v = ([25, 10, 5, 1] as const).find(c => stackOf(s, c) > 0)!;
  const before = stackOf(s, v);
  tray(s, v);
  expect(stackOf(s, v)).toBe(before - 1);
  expect(onTable(s)).toEqual([v]);
  s.tap('[data-role="table-coin"][data-index="0"]');
  expect(stackOf(s, v)).toBe(before);
  expect(onTable(s)).toEqual([]);
});

test('a stack at 0 does nothing when tapped: no coin, no wrong answer', () => {
  const s = purseGame();
  const v = ([25, 10, 5, 1] as const).find(c => stackOf(s, c) > 0)!;
  const n = stackOf(s, v);
  for (let i = 0; i < n + 3; i++) tray(s, v);
  expect(onTable(s)).toEqual(Array(n).fill(v));
  expect(stackOf(s, v)).toBe(0);
  expect(s.q(`[data-role="tray-coin"][data-value="${v}"]`)!.getAttribute('aria-disabled')).toBe('true');
  expect(s.q('[data-role="message"]')!.textContent).toBe('');
});

test('the stacks always equal the purse minus the table, through a hint and a resize', () => {
  const s = purseGame();
  const start = purseOf(s);
  const coins = ([25, 10, 5, 1] as const).filter(c => start[c] > 0).slice(0, 2);
  fill(s, coins);
  hint(s);
  window.dispatchEvent(new Event('resize'));
  const left = purseOf(s);
  for (const c of [1, 5, 10, 25] as const) expect(left[c]).toBe(start[c] - coins.filter(x => x === c).length);
});

test('Pass at level 4 fills the table with a way made of the purse; Next starts empty with fresh stacks', () => {
  const s = purseGame();
  const start = purseOf(s);
  s.advance(500);
  s.tap('[data-action="pass"]');
  s.advance(5000);
  const way = onTable(s);
  expect(total(way)).toBe(target(s));
  for (const c of [1, 5, 10, 25] as const) expect(way.filter(x => x === c).length).toBeLessThanOrEqual(start[c]);
  expect(bubble(s)).toMatch(/^One way: /);
  s.tap('[data-action="next"]');
  s.advance(ADVANCE_MS);
  expect(onTable(s)).toEqual([]);
  // The next problem may be a coin or dollars one (this fixture has coin level 4 with dollars off, so her first result turns it on).
  if (s.q('[data-role="stack"]')) expect(total(Object.values(purseOf(s)))).toBeGreaterThan(0);
});

test('a table that cannot reach the amount gets "Not enough yet." then the take-one-off message', () => {
  for (let seed = 1; seed < 400; seed++) {
    const s = setup(seed, { moneyShare: 1 }, calibrated(4));
    if (!s.q('.money-problem[data-mode="build"][data-level="4"]')) { s.app.destroy(); continue; }
    const purse = purseOf(s);
    const goal = target(s);
    let stuck: number[] | null = null;
    for (let q = 0; q <= purse[25] && !stuck; q++) for (let d = 0; d <= purse[10] && !stuck; d++) for (let n = 0; n <= purse[5] && !stuck; n++) for (let p = 0; p <= purse[1] && !stuck; p++) {
      const t = [...Array(q).fill(25), ...Array(d).fill(10), ...Array(n).fill(5), ...Array(p).fill(1)];
      if (t.length > 0 && total(t) < goal && !canReach(purse, t, goal)) stuck = t;
    }
    if (!stuck) { s.app.destroy(); continue; }
    fill(s, stuck);
    hint(s);
    expect(bubble(s)).toBe('Not enough yet.');
    hint(s);
    expect(bubble(s)).toBe("These coins can't make it with what you have. Take one off.");
    return;
  }
  throw new Error('no seed gave a stuck table');
});

test('Check on an empty level-4 table is ignored', () => {
  const s = purseGame();
  check(s);
  expect(s.saved).toHaveLength(0);
  expect(s.q('[data-role="message"]')!.textContent).toBe('');
});

// ---- Dollars (build) ----
import { dollarsWay } from '../core/dollars';

/** A progress with dollars on and her dollars ladder settled at `level`. */
const dollarsProgress = (level: number): Progress => ({
  ...defaultProgress(), dollarsOn: true, money: { level: 3, window: [], calibrationLeft: 0 }, dollars: { level, window: [], calibrationLeft: 0 },
});
/** The first seed whose first problem is a dollars problem of the wanted mode and level. */
function dollarsGame(mode: 'build' | 'count', level: number): S {
  for (let seed = 1; seed < 800; seed++) {
    const s = setup(seed, { moneyShare: 1 }, dollarsProgress(level));
    if (s.q(`.money-problem[data-kind="dollars"][data-mode="${mode}"][data-level="${level}"]`)) return s;
    s.app.destroy();
  }
  throw new Error(`no seed gave a dollars ${mode} problem at level ${level}`);
}

test('dollars build: tray taps put pieces on the table in order, a table tap takes one off, no total is shown', () => {
  const s = dollarsGame('build', 2);
  fill(s, [2000, 100, 25]);
  expect(onTable(s)).toEqual([2000, 100, 25]);
  s.tap('[data-role="table-coin"][data-index="1"]');
  expect(onTable(s)).toEqual([2000, 25]);
  expect(s.q('.money-problem')!.textContent).not.toMatch(/so far|total/i);
});

test('dollars build: the right amount by the usual way and by an odd route is right; the wrong amount is not', () => {
  const s = dollarsGame('build', 1);
  const way = dollarsWay(target(s), 1);
  const i = way.findIndex(v => v === 100 || v === 200);
  const odd = [...way.slice(0, i), ...(way[i] === 200 ? [100, 100] : [25, 25, 25, 25]), ...way.slice(i + 1)];
  fill(s, [...odd, 5]);
  check(s);
  expect(s.saved).toHaveLength(0);
  s.tap(`[data-role="table-coin"][data-index="${odd.length}"]`);
  check(s);
  expect(s.saved).toHaveLength(1);
});

test('dollars build: Check on an empty table is ignored, and the table holds at most 20 pieces', () => {
  const s = dollarsGame('build', 1);
  check(s);
  expect(s.saved).toHaveLength(0);
  for (let i = 0; i < 25; i++) tray(s, 5);
  expect(onTable(s)).toHaveLength(MONEY_TABLE_MAX);
});

test('dollars build hints: not enough, a change dismisses it, a second press with no change names a piece', () => {
  const s = dollarsGame('build', 2);
  hint(s);
  expect(bubble(s)).toBe('Not enough yet.');
  tray(s, 5);
  expect(bubble(s)).toBe('');
  hint(s);
  expect(bubble(s)).toBe('Not enough yet.');
  hint(s);
  expect(bubble(s)).toMatch(/^Try adding a /);
});

test('dollars build: Pass fills the table with the largest-first way and says so; Next starts empty', () => {
  const s = dollarsGame('build', 2);
  fill(s, [5]);
  s.advance(500);
  s.tap('[data-action="pass"]');
  s.advance(5000);
  expect(onTable(s)).toEqual(dollarsWay(target(s), 2));
  expect(bubble(s)).toMatch(/^One way: \$/);
  s.tap('[data-action="next"]');
  s.advance(ADVANCE_MS);
  expect(onTable(s)).toEqual([]);
});

test('dollars build: her pieces survive a re-render and a resize', () => {
  const s = dollarsGame('build', 3);
  fill(s, [5000, 25]);
  hint(s);
  window.dispatchEvent(new Event('resize'));
  expect(onTable(s)).toEqual([5000, 25]);
});

// ---- Dollars (count) ----
const cellTexts = (s: S) => [...s.root.querySelectorAll('[data-role="answer"] .cell')].map(c => c.textContent);

test('dollars count: typing the digits of the total in cents is right', () => {
  const s = dollarsGame('count', 1);
  s.typeAnswer(target(s));
  s.tap('[data-key="submit"]');
  expect(s.saved).toHaveLength(1);
  expect(s.saved[0].streak).toBe(1);
});

test('dollars count: too few digits is wrong (the first digit alone reads as cents)', () => {
  const s = dollarsGame('count', 1);
  s.typeAnswer(Number(String(target(s))[0]));
  s.tap('[data-key="submit"]');
  expect(s.saved).toHaveLength(0);
});

test.each([1, 2, 3])('dollars count at level %i: the pad takes at most the level box count (3, 4, 5)', level => {
  const s = dollarsGame('count', level);
  for (const k of ['1', '2', '3', '4', '5', '6', '7']) s.tap(`[data-key="${k}"]`);
  expect(cellTexts(s).filter(t => t !== '')).toHaveLength(level + 2);
});

test('dollars count: Pass says the answer in dollars and fills the ghost digits', () => {
  const s = dollarsGame('count', 2);
  s.advance(500);
  s.tap('[data-action="pass"]');
  s.advance(5000);
  expect(bubble(s)).toMatch(/^The answer is \$\d+\.\d\d\.$/);
  const ghosts = [...s.root.querySelectorAll('[data-role="ghosts"] .cell')].map(c => c.textContent).join('');
  expect(Number(ghosts)).toBe(target(s));
});

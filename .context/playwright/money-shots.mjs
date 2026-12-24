// Layout check for coin problems (2026-12-22): build-an-amount and count-a-pile at levels 1-4 (4 = the purse: stack counts, taps until every stack is empty), per view.
// Fixture: progress v13 (its own key), money ladder at level L (calibrating, so every problem is that level), ?moneyShare=1.
// Per problem: fresh, 20 coins on the table (build), hint 1, wrong Check, Pass. Checks: no page scroll; the problem, table and
// coins inside the stage and the viewport; the problem does not move when a hint shows; tray coins and Check >= 44px, inside the
// controls and below the problem, pad hidden (build) or keys >= 44px (count); answer boxes visible (count).
// Usage (dev server running, see .context/running.md): URL=http://localhost:5173 node money-shots.mjs  (SEEDS=n per mode and level)
import { chromium } from 'playwright';
const URL = process.env.URL ?? 'http://localhost:5173';
const OUT = '/tmp/claude-1000/pw/out';
const SEEDS = +(process.env.SEEDS ?? 4);
const KEY = 'math-practice-progress-v14';
const views = process.env.VIEWS ? JSON.parse(process.env.VIEWS) : [
  ['se-tab', 375, 553], ['ip15', 393, 852], ['ip15-land', 852, 393], ['ipad102-p', 810, 1080], ['ipad102-p-tab', 810, 1005], ['ipad102-l-tab', 1080, 740],
];
const op = { level: 1, window: [], calibrationLeft: 10 };
const fixture = (level, dl) => ({
  version: 14, unlocked: ['addition'], addition: { level: 4, window: [], calibrationLeft: 0 }, subtraction: op, multiplication: op, division: op,
  streak: 0, bestStreak: 0, total: 41, muted: false, installTipShown: true, welcome: null,
  day: { date: null, right: 0, days: 0, lastDone: null, practised: 0 }, hiddenAt: Date.now(),
  world: { items: [], picksUsed: 0, offer: null }, shapes: { addition: op, subtraction: op }, blocks: { addition: op, subtraction: op },
  numbers: { skip: op, place: op },
  // coins: the ladder at `level`, calibrating, dollars off. dollars (dl = its level): coins settled at 3, dollars calibrating at dl, on.
  money: dl ? { level: 3, window: [], calibrationLeft: 0 } : { level, window: [], calibrationLeft: 10 },
  dollars: { level: dl ?? 1, window: [], calibrationLeft: 10 }, dollarsOn: !!dl,
});

const check = ([mode, expectTable]) => {
  const out = [];
  const r = e => e?.getBoundingClientRect();
  const inside = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
  const view = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  const de = document.documentElement;
  if (de.scrollHeight > innerHeight + 1) out.push(`scrollH ${de.scrollHeight}>${innerHeight}`);
  if (de.scrollWidth > innerWidth + 1) out.push(`scrollW ${de.scrollWidth}>${innerWidth}`);
  const prob = document.querySelector('.money-problem');
  if (!prob) return ['no money problem'];
  if (prob.dataset.mode !== mode) out.push(`mode ${prob.dataset.mode} is not ${mode}`);
  const stage = r(document.querySelector('.stage')), area = r(document.querySelector('.problem-area')), ctl = r(document.querySelector('.controls'));
  const side = ctl.left >= stage.right - 1;
  const pr = r(prob);
  if (!inside(pr, view)) out.push('problem off-screen');
  if (!inside(pr, area)) out.push(`problem outside the problem area (${Math.round(pr.bottom)} vs ${Math.round(area.bottom)})`);
  for (const c of document.querySelectorAll('.money-problem .coin, .money-problem .bill')) {
    const b = r(c);
    if (!inside(b, view) || !inside(b, area)) { out.push('a coin is outside the stage or screen'); break; }
  }
  if (mode === 'build') {
    const table = r(prob.querySelector('.coin-table'));
    for (const c of prob.querySelectorAll('.coin-table .coin, .coin-table .bill')) if (!inside(r(c), table)) { out.push('a table coin spills out of the table'); break; }
    if (expectTable !== null && prob.querySelectorAll('.coin-table .coin, .coin-table .bill').length !== expectTable) out.push(`${prob.querySelectorAll('.coin-table .coin, .coin-table .bill').length} coins on the table, not ${expectTable}`);
    if (!document.querySelector('.pad').hidden) out.push('pad shown on a build problem');
    const tray = [...document.querySelectorAll('[data-role="tray-coin"]')];
    if (tray.length < 3) out.push(`${tray.length} tray coins`);
    for (const c of tray) {
      const b = r(c);
      if (b.width < 44 || b.height < 44) out.push(`tray coin ${Math.round(b.width)}x${Math.round(b.height)} < 44`);
      if (!inside(b, ctl) || !inside(b, view)) out.push('tray coin outside the controls');
      if (!side && b.top < pr.bottom - 1) out.push('tray under the problem');
    }
    if (prob.dataset.level === "4" && !prob.dataset.kind) {
      for (const c of tray) {
        const badge = c.querySelector(".stack");
        if (!badge) { out.push("a level-4 tray coin has no stack count"); continue; }
        const bb = r(badge);
        if (!inside(bb, ctl) || !inside(bb, view)) out.push("a stack count is outside the controls");
        if (badge.textContent === "×0" && c.getAttribute("aria-disabled") !== "true") out.push("an empty stack is not aria-disabled");
      }
    }
    for (const row of document.querySelectorAll('.tray-row')) if (!inside(r(row), ctl)) out.push('a tray row is outside the controls');
    const chk = document.querySelector('[data-action="check"]');
    if (chk) { const b = r(chk); if (b.height < 44 || !inside(b, view)) out.push(`Check ${Math.round(b.height)}px or off-screen`); }
  } else {
    if (document.querySelector('.pad').hidden) out.push('pad hidden on a count problem');
    const cells = [...document.querySelectorAll('[data-role="answer"] .cell')].map(r);
    if (!cells.length) out.push('no answer boxes');
    if (cells.some(c => c.height < 38 || !inside(c, area))) out.push('an answer box is small or outside the stage');
    for (const e of document.querySelectorAll('[data-role="answer"] .dollar-sign, [data-role="answer"] .point')) if (!inside(r(e), area)) out.push('the $ or the point is outside the stage');
    const keys = [...document.querySelectorAll('.key')].filter(k => k.offsetParent !== null);
    if (keys.some(k => r(k).height < 44)) out.push('a key under 44px');
  }
  return out;
};

const browser = await chromium.launch({ channel: 'chromium' });
let failures = 0;
async function open(w, h, level, seed, dl) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 1000 });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.addInitScript(([p, s, key]) => {
    localStorage.setItem(key, JSON.stringify(p));
    let first = true; const real = Date.now;
    Date.now = () => (first ? (first = false, s * 7919) : real());
  }, [fixture(level, dl), seed, KEY]);
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const s = document.createElement('style'); s.textContent = '.robo{transition:none!important}'; document.head.append(s);
  }));
  await page.goto(URL + '?moneyShare=1&shapeShare=0&blockShare=0&numberShare=0');
  await page.waitForSelector('.money-problem', { state: 'attached' });
  return { ctx, page, errors };
}
const tap = (page, sel) => page.dispatchEvent(sel, 'pointerdown');

for (const [name, w, h] of views) {
  const issues = new Set();
  const seen = new Set();
  for (const [kind, level] of [...[1, 2, 3, 4].map(l => ['coins', l]), ...[1, 2, 3].map(l => ['dollars', l])]) for (const mode of ['build', 'count']) {
    const L = kind === 'dollars' ? 'D' : 'L';
    let done = 0;
    for (let seed = 1; done < SEEDS && seed <= SEEDS * 12; seed++) {
      const { ctx, page, errors } = await open(w, h, level, seed, kind === 'dollars' ? level : undefined);
      const got = await page.$eval('.money-problem', p => p.dataset.mode + (p.dataset.kind ? ':dollars' : ''));
      if (got !== mode + (kind === 'dollars' ? ':dollars' : '')) { await ctx.close(); continue; }
      const first = done++ === 0;
      const tag = s => `${L}${level} ${mode} #${done} ${s}`;
      const add = (s, list) => list.forEach(i => issues.add(`${i} [${tag(s)}]`));
      const shot = s => first ? page.screenshot({ path: `${OUT}/money-${name}-${L}${level}-${mode}-${s}.png` }) : null;
      seen.add(`${kind === 'dollars' ? 'd' : ''}${mode}${level}`);
      add('fresh', await page.evaluate(check, [mode, mode === 'build' ? 0 : null])); await shot('fresh');
      if (mode === 'build') {
        let want = 20;
        if (kind === 'dollars') { // half nickels, half the biggest piece of the level (wide bills stress the table)
          const big = level === 1 ? 5 : level === 2 ? 2000 : 10000;
          for (let i = 0; i < 20; i++) await tap(page, `[data-role="tray-coin"][data-value="${i < 10 ? 5 : big}"]`);
        } else if (level === 4) { // the purse: tap every coin until its stack is empty (one extra tap each does nothing)
          const stacks = await page.$$eval('[data-role="tray-coin"]', els => els.map(e => [e.dataset.value, +e.querySelector(".stack").textContent.slice(1)]));
          want = stacks.reduce((a, [, n]) => a + n, 0);
          for (const [v, n] of stacks) for (let i = 0; i < n + 1; i++) await tap(page, `[data-role="tray-coin"][data-value="${v}"]`);
        } else {
          for (let i = 0; i < 20; i++) await tap(page, '[data-role="tray-coin"][data-value="1"]');
          await tap(page, '[data-role="tray-coin"][data-value="1"]'); // the 21st does nothing
        }
        await page.waitForTimeout(150);
        const before = await page.$eval('.money-problem', p => { const b = p.getBoundingClientRect(); return [b.top, b.height]; });
        add('full table', await page.evaluate(check, [mode, want])); await shot('full');
        await page.waitForTimeout(500);
        await tap(page, '[data-action="hint"]');
        await page.waitForTimeout(400);
        add('hint1', await page.evaluate(check, [mode, want]));
        const after = await page.$eval('.money-problem', p => { const b = p.getBoundingClientRect(); return [b.top, b.height]; });
        if (Math.abs(after[0] - before[0]) > 1 || Math.abs(after[1] - before[1]) > 1) add('hint1', [`the problem moved/resized ${before} -> ${after}`]);
        await shot('hint1');
        await tap(page, '[data-action="check"]');
        await page.waitForTimeout(400);
        add('wrong check', await page.evaluate(check, [mode, want])); await shot('wrong');
      } else {
        await tap(page, '[data-action="hint"]'); await page.waitForTimeout(400);
        add('hint1', await page.evaluate(check, [mode, null])); await shot('hint1');
      }
      await page.waitForTimeout(500);
      await tap(page, '[data-action="pass"]');
      await page.waitForTimeout(400);
      for (let i = 0; i < 12 && !(await page.$('[data-action="next"]')); i++) await page.dispatchEvent('[data-role="bubble"]', 'pointerdown');
      await page.waitForTimeout(300);
      add('passed', await page.evaluate(check, [mode, null])); await shot('passed');
      add('errors', errors);
      await ctx.close();
    }
    if (done < SEEDS) issues.add(`only ${done} ${mode} problems at ${L}${level} [coverage]`);
  }
  const ok = issues.size === 0;
  if (!ok) failures++;
  console.log(`money-${name}`.padEnd(24), ok ? 'ok' : 'FAIL', [...seen].sort().join(' '),
    ok ? '' : '\n    ' + [...issues].slice(0, 20).join('\n    '));
}
await browser.close();
process.exit(failures ? 1 : 0);

import { chromium } from 'playwright';
const URL = process.env.URL ?? 'http://localhost:5173';
const OUT = '/tmp/claude-1000/pw/out';
const SEEDS = +(process.env.SEEDS ?? 15);
const LONG = "1 + 1 + 8 = 10. That's more than 9, so 0 goes in the answer and the 1 carries to the thousands.";
const views = process.env.VIEWS ? JSON.parse(process.env.VIEWS) : [
  ['se-tab', 375, 553], ['se-standalone', 375, 647], ['ip15-tab', 393, 659], ['ip15', 393, 852],
  ['ipad-p', 820, 1180], ['ipad-l', 1180, 820], ['ipad-l-tab', 1180, 745], ['ipad102-l-tab', 1080, 740], ['ipad102-p', 810, 1080], ['ipad102-p-tab', 810, 1005], ['se-land', 667, 375], ['ip15-land', 852, 393], ['ip15-land-notch', 852, 393],
  ['ipad6-l', 1024, 768], ['ipad6-l-tabs', 1024, 665], ['ipad102-l-tabs', 1080, 707], ['ipad6-p-tabs', 768, 918],
];
const STORAGE_KEY = 'math-practice-progress-v11';
// Fixtures under the v11 key are read once and upgraded; the app saves (and never again writes v11) under the v12 key.
const SAVE_KEY = 'math-practice-progress-v12'; // fixtures are v12 records under this key (read once, upgraded)
const SAVED_KEY = 'math-practice-progress-v14'; // what the app writes (read this to see her saved state)
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const TODAY = ymd(new Date()), YESTERDAY = ymd(new Date(Date.now() - 86_400_000));
const ATTEMPT_CAP = 20;

// The dev-only ?shapeShare=0, ?blockShare=0, ?numberShare=0 and ?moneyShare=0 keep every other flow on plain arithmetic (by default a third of add/sub problems are
// blank shapes and a quarter base-ten blocks, and answerNow reads the top/bottom rows neither has); the shapes flow passes
// ?shapeShare=1, the blocks flow ?blockShare=1 and the numbers flow ?numberShare=1 itself (number sense: 1/6 of all problems by default).
const withShare = q => {
  const p = new URLSearchParams(q.replace(/^\?/, ''));
  for (const k of ['shapeShare', 'blockShare', 'numberShare', 'moneyShare']) if (!p.has(k)) p.set(k, '0');
  if (!p.has('factorShare')) p.set('factorShare', process.env.FACTOR_SHARE ?? '0'); // FACTOR_SHARE=1 shows every stacked division as `3 × ▢▢ = 516`
  return '?' + p.toString();
};

// OP=× (default) or OP=÷ picks the operation under test, at the levels that stress its picture.
// The fixture saves a running unlock welcome for that op, so the first problem is always that op
// (see src/core/path.ts pickOp); the retry loop below stays only as a safety net.
const OP = process.env.OP ?? '×';
const OP_KEY = OP === '÷' ? 'division' : 'multiplication';
const LEVELS = process.env.LEVELS ? JSON.parse(process.env.LEVELS) : OP === '÷' ? [1, 2, 6, 7, 8, 9] : [1, 7, 8, 9]; // LEVELS=[7,8] runs just those (the stacked levels)
const nine = { level: 9, window: [], calibrationLeft: 0 };
function progressFor(level) {
  return {
    version: 11,
    unlocked: ['addition', 'subtraction', 'multiplication', 'division'],
    addition: nine,
    subtraction: nine,
    multiplication: OP === '÷' ? nine : { level, window: [], calibrationLeft: 0 },
    division: OP === '÷' ? { level, window: [], calibrationLeft: 0 } : nine,
    welcome: { op: OP_KEY, left: 3 },
    streak: 12, bestStreak: 12, total: +(process.env.TOTAL ?? 12), muted: false, installTipShown: false,
    // Hidden just now, so there's no welcome: flows that want one set hiddenAt: null.
    day: { date: null, right: 0, days: 0, lastDone: null, practised: 0 }, hiddenAt: Date.now(),
    world: { items: [], picksUsed: 0, offer: null },
    shapes: { addition: { level: 1, window: [], calibrationLeft: 10 }, subtraction: { level: 1, window: [], calibrationLeft: 10 } },
    blocks: { addition: { level: 1, window: [], calibrationLeft: 10 }, subtraction: { level: 1, window: [], calibrationLeft: 10 } },
  };
}

const browser = await chromium.launch({ channel: 'chromium' });
let failures = 0;

// Robo stands beside the pad on wide upright screens and peeks (hidden) on phones; elsewhere either is fine.
const STANDS = ['ipad102-p', 'ipad102-p-tab', 'ipad-p', 'ipad6-p-tabs'];
const PEEKS = ['se-tab', 'se-standalone', 'ip15-tab', 'ip15'];

const expectFor = name => STANDS.includes(name) ? 'stand' : PEEKS.includes(name) ? 'peek' : null;

function measure([longHint, expect]) {
  const r = s => document.querySelector(s)?.getBoundingClientRect();
  if (longHint) { const b = document.querySelector('[data-role="bubble"]'); b.textContent = longHint; b.classList.remove('empty'); b.classList.toggle('long', longHint.length > 70); }
  const top = r('.topbar'), prob = r('.problem'), msg = r('[data-role="message"]'), ctl = r('.controls'), stage = r('.stage');
  const bubbleEl = document.querySelector('[data-role="bubble"]');
  const bub = bubbleEl.classList.contains('empty') ? null : bubbleEl.getBoundingClientRect();
  // Only present once the first Hint reveals the multiplication picture (empty .picture-host is display:none).
  const pictureEl = document.querySelector('[data-role="picture"]');
  const pic = pictureEl && pictureEl.childElementCount > 0 ? pictureEl.getBoundingClientRect() : null;
  const side = ctl.left >= stage.right - 1;
  const issues = [];
  const de = document.documentElement;
  if (de.scrollHeight > innerHeight + 1) issues.push(`scrollH ${de.scrollHeight}>${innerHeight}`);
  if (de.scrollWidth > innerWidth + 1) issues.push(`scrollW ${de.scrollWidth}>${innerWidth}`);
  if (prob.top < top.bottom - 1) issues.push(`problem over topbar ${Math.round(top.bottom - prob.top)}`);
  const lowestBottom = pic ? Math.max(prob.bottom, msg.bottom, pic.bottom) : Math.max(prob.bottom, msg.bottom);
  if (!side && lowestBottom > ctl.top + 1) issues.push(`problem/msg/picture under controls ${Math.round(lowestBottom - ctl.top)}`);
  if (side && prob.right > ctl.left + 1) issues.push('problem into controls');
  if (side && pic && pic.right > ctl.left + 1) issues.push('picture into controls');
  if (prob.left < -1 || prob.right > innerWidth + 1) issues.push('problem off-screen x');
  if (ctl.bottom > innerHeight + 1) issues.push(`controls below viewport ${Math.round(ctl.bottom - innerHeight)}`);
  if (pic) {
    if (pic.left < -1 || pic.right > innerWidth + 1) issues.push('picture off-screen x');
    // Normal flex-column flow keeps the picture below the problem, so this is a tripwire, not expected to fire.
    if (pic.top < prob.bottom - 1) issues.push(`picture overlaps problem ${Math.round(prob.bottom - pic.top)}`);
    // .problem-area has no overflow clipping and sizes --cell off 100cqh: a tall level-8/9 picture can
    // spill past it and paint over the message line even when nothing scrolls and controls look fine
    // (this is the overflow risk the Task 5 reviewer flagged for level 7-9's worst-case block counts).
    if (pic.bottom > msg.top + 1) issues.push(`picture over message ${Math.round(pic.bottom - msg.top)}`);
    // .picture-host clips (overflow-x: hidden) or scrolls (overflow-y: auto) anything fitPicture() didn't
    // fit — the rects above can't see that, since the host's own box stays within budget either way.
    const { scrollHeight: sh, clientHeight: ch, scrollWidth: sw, clientWidth: cw } = pictureEl;
    if (sh > ch + 1 || sw > cw + 1) issues.push(`picture clipped ${sh}x${sw} > ${ch}x${cw}`);
  }
  if (bub) {
    if (bub.top < 0) issues.push(`bubble off top ${Math.round(-bub.top)}`);
    if (bub.left < 0 || bub.right > innerWidth) issues.push('bubble off-screen x');
    if (bub.bottom > prob.top + 1) issues.push(`bubble covers problem ${Math.round(bub.bottom - prob.top)}`);
    if (side && bub.right > ctl.left + 1) issues.push('bubble over controls');
  }
  // [data-role="top"] has no .cell in the horizontal (multiplication) equation — it's a plain operand
  // span, not a cell row (see horizontalProblemView.ts) — so this reads the answer row's leading cell
  // instead. Every row shares the same `.row` height rule, so the value is identical to the old
  // `[data-role="top"] .cell` reading for addition/subtraction too; this is not a behaviour change there.
  // A block tap form has no answer row and its pad is hidden (the choices answer it; blockCheck measures those).
  const cellEl = document.querySelector('[data-role="answer"] .cell');
  const cell = cellEl ? cellEl.getBoundingClientRect().height : Infinity;
  const shownKeys = [...document.querySelectorAll('.key')].filter(k => k.offsetParent !== null);
  const key = shownKeys.length ? Math.min(...shownKeys.map(k => k.getBoundingClientRect().height)) : Infinity;
  const act = Math.min(...[...document.querySelectorAll('.action')].map(k => k.getBoundingClientRect().height));
  if (cell < 38) issues.push(`cell ${cell.toFixed(0)}<38`);
  if (key < 44) issues.push(`key ${key.toFixed(0)}<44`);
  if (act < 44) issues.push(`action ${act.toFixed(0)}<44`);
  // Robo: wherever it is, it never covers the problem, answer boxes, bubble, picture or controls.
  const roboEl = document.querySelector('[data-role="robo"]');
  const shown = roboEl && !roboEl.hidden;
  if (expect === 'stand' && !shown) issues.push('Robo should stand here');
  if (expect === 'peek' && shown) issues.push('Robo should peek here');
  if (shown && !roboEl.hasAttribute('data-away')) {
    const hit = (a, b) => a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
    const place = roboEl.dataset.place;
    const rb = roboEl.getBoundingClientRect();
    const said = document.querySelector('[data-role="robo-bubble"]');
    const rbub = said && !said.classList.contains('empty') ? said.getBoundingClientRect() : null;
    const answer = r('[data-role="answer"]');
    if (rb.left < -1 || rb.right > innerWidth + 1 || rb.top < -1 || rb.bottom > innerHeight + 1) issues.push(`Robo off-screen (${place})`);
    for (const [n, b] of [['controls', ctl], ['problem', prob], ['answer', answer], ['bubble', bub], ['picture', pic]]) {
      if (hit(rb, b)) issues.push(`Robo (${place}) over ${n}`);
      if (hit(rbub, b)) issues.push(`Robo's bubble (${place}) over ${n}`);
    }
    if (place === 'up' && (rb.left < stage.left - 1 || rb.right > stage.right + 1 || rb.top < stage.top - 1 || rb.bottom > stage.bottom + 1)) issues.push('Robo up outside the stage');
    if (getComputedStyle(roboEl).pointerEvents !== 'none') issues.push('Robo takes taps');
  }
  return { issues, cell, key, act, bubbleOverTopbar: bub ? bub.top < top.bottom : false };
}

// ROBO_ONLY=1 skips the per-level picture checks and runs only the Robo flow below.
// WORLD_ONLY=1 runs only the world flow at the end.
const WORLD_ONLY = !!process.env.WORLD_ONLY;
// SHAPES_ONLY=1 runs just the blank-shapes flow at the end.
const SHAPES_ONLY = !!process.env.SHAPES_ONLY;
// BLOCKS_ONLY=1 runs just the block-problems flow at the very end.
const BLOCKS_ONLY = !!process.env.BLOCKS_ONLY;
// NUMBERS_ONLY=1 runs just the number-sense flow (the last one).
const NUMBERS_ONLY = !!process.env.NUMBERS_ONLY;
// FRIENDS_ONLY=1 runs just the friends flow (the very last one).
const FRIENDS_ONLY = !!process.env.FRIENDS_ONLY;
// STRATEGY_ONLY=1 runs just the mental-strategy hints flow (ten-frames; the last one).
const STRATEGY_ONLY = !!process.env.STRATEGY_ONLY;
for (const level of process.env.ROBO_ONLY || WORLD_ONLY || SHAPES_ONLY || BLOCKS_ONLY || NUMBERS_ONLY || FRIENDS_ONLY || STRATEGY_ONLY ? [] : LEVELS) {
  const progress = progressFor(level);
  for (const [name, w, h] of views) {
    for (const tip of [false, true]) {
      const label = `${OP === '÷' ? 'D' : 'L'}${level}-${name}${tip ? '-tip' : ''}`;
      const agg = { issues: new Set(), cells: [], keys: [], overTop: 0, states: 0, maxAttempts: 0 };
      for (let seed = 1; seed <= SEEDS; seed++) {
        // Problem selection is probabilistic (REVIEW_SHARE draws addition/subtraction too), so retry
        // with a different derived seed until the rendered op is OP, up to ATTEMPT_CAP attempts.
        let ctx, page, attempts = 0, gotMult = false;
        for (attempts = 1; attempts <= ATTEMPT_CAP; attempts++) {
          ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 1000 });
          page = await ctx.newPage();
          page.on('pageerror', e => agg.issues.add('PAGEERROR ' + e.message));
          const trySeed = seed * 1000 + attempts;
          await page.addInitScript(([p, tip, s, key]) => {
            localStorage.setItem(key, JSON.stringify(p));
            if (tip) Object.defineProperty(navigator, 'standalone', { value: false });
            let first = true; const real = Date.now;
            Date.now = () => (first ? (first = false, s * 7919) : real());
          }, [progress, tip, trySeed, STORAGE_KEY]);
          // These checks measure layout, not motion: settle Robo's glide between places at once.
          await page.addInitScript(() => addEventListener('DOMContentLoaded', () => {
            const s = document.createElement('style'); s.textContent = '.robo{transition:none!important}'; document.head.append(s);
          }));
          if (name.endsWith('notch')) await page.addInitScript(() => addEventListener('DOMContentLoaded', () => {
            const s = document.createElement('style'); s.textContent = '.app{padding-left:59px!important;padding-right:59px!important}'; document.head.append(s);
          }));
          await page.goto(URL + withShare(''));
          await page.waitForSelector('[data-role="answer"]', { state: 'attached' });
          const op = await page.$eval('[data-role="op"]', e => e.textContent);
          if (op === OP) { gotMult = true; break; }
          await ctx.close();
        }
        agg.maxAttempts = Math.max(agg.maxAttempts, attempts);
        if (!gotMult) { agg.issues.add(`no ${OP} after ${ATTEMPT_CAP} attempts [seed ${seed}]`); continue; }
        const cellsThisProblem = [];
        const snap = async (tag, longHint) => {
          const m = await page.evaluate(measure, [longHint, expectFor(name)]);
          m.issues.forEach(i => agg.issues.add(`${i} [seed ${seed} ${tag}]`));
          agg.cells.push(m.cell); agg.keys.push(m.key); agg.states++; if (m.bubbleOverTopbar) agg.overTop++;
          cellsThisProblem.push(m.cell);
          if (seed === 1 && tag === 'hint3') await page.screenshot({ path: `${OUT}/${label}.png` });
        };
        await snap('empty');
        for (let i = 1; i <= 12; i++) {
          if (await page.$eval('[data-action="hint"]', b => b.disabled)) break;
          await page.dispatchEvent('[data-action="hint"]', 'pointerdown');
          await snap(`hint${i}`);
        }
        for (const d of '1234') await page.dispatchEvent(`[data-key="${d}"]`, 'pointerdown');
        await snap('typed');
        await page.dispatchEvent('[data-action="pass"]', 'pointerdown');
        await snap('passing');
        for (let i = 0; i < 12 && !(await page.$('[data-action="next"]')); i++) await page.dispatchEvent('[data-role="bubble"]', 'pointerdown');
        await snap('passed');
        if (seed === 1) await page.screenshot({ path: `${OUT}/${label}-passed.png` });
        if (Math.max(...cellsThisProblem) - Math.min(...cellsThisProblem) > 0.5) agg.issues.add(`cell size changed within problem [seed ${seed}]`);
        await snap('longhint', LONG);
        if (seed === 1) await page.screenshot({ path: `${OUT}/${label}-long.png` });
        await ctx.close();
      }
      const ok = agg.issues.size === 0;
      if (!ok) failures++;
      const issues = [...agg.issues];
      console.log(label.padEnd(22), ok ? 'ok  ' : 'FAIL',
        `cell ${Math.min(...agg.cells).toFixed(0)}-${Math.max(...agg.cells).toFixed(0)}px key ${Math.min(...agg.keys).toFixed(0)}px bubble>topbar ${agg.overTop}/${agg.states}` +
        (agg.maxAttempts > 2 ? ` [max ${agg.maxAttempts} attempts to roll ${OP}]` : ''),
        ok ? '' : '\n    ' + issues.slice(0, 6).join('\n    ') + (issues.length > 6 ? `\n    …+${issues.length - 6}` : ''));
    }
  }
}
// ---- Robo flow, once per view: thinking, up with a hint (then rotated and back), wrong (red), and mid-moment
// frames for a walk (40th star), a high five (division level-up) and a kick (division unlock), then every
// celebration (each level-up and 20-star style, conga-2 and conga-10) forced with ?roboRng. RM=1 runs it with
// prefers-reduced-motion. Screenshots: OUT/robo-<view>-<state>.png
const RM = !!process.env.RM;
const all9 = ['addition', 'subtraction', 'multiplication', 'division'];
const roboFixtures = {
  walk: { ...progressFor(1), total: 39 },
  highFive: { ...progressFor(1), unlocked: all9, total: 12, multiplication: nine,
    division: { level: 1, window: [1], calibrationLeft: 9 }, welcome: { op: 'division', left: 3 } },
  kick: { ...progressFor(1), unlocked: all9.slice(0, 3), total: 12, division: { level: 1, window: [], calibrationLeft: 10 },
    multiplication: { level: 1, window: [1], calibrationLeft: 9 }, welcome: { op: 'multiplication', left: 3 } },
  welcome: { ...progressFor(1), total: 39, hiddenAt: null },
};
// The next right answer completes day N (9 right today, N - 1 days in a row up to yesterday).
// Picks already spent for those days (real data always has them), so day 7 and 12 owe none and play their celebration.
const dayFixture = n => ({ ...progressFor(1), total: 12, day: { date: TODAY, right: 9, days: n - 1, lastDone: YESTERDAY, practised: n - 1 },
  world: { items: [], picksUsed: Math.ceil((n - 1) / 3), offer: null } });

async function open(name, w, h, progress, query = '', seed = 7919, key = STORAGE_KEY) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 1000, reducedMotion: RM ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('PAGEERROR ' + e.message));
  await page.addInitScript(([p, key, s]) => {
    localStorage.setItem(key, JSON.stringify({ ...p, installTipShown: true }));
    let first = true; const real = Date.now;
    Date.now = () => (first ? (first = false, s) : real());
  }, [progress, key, seed]);
  await page.goto(URL + withShare(query));
  await page.waitForSelector('[data-role="answer"], [data-role="choice"]', { state: 'attached' }); // a block tap form has no answer row
  await page.waitForTimeout(300); // first ResizeObserver measure
  return { ctx, page, errors };
}

const answerNow = page => page.evaluate(() => {
  const t = s => document.querySelector(s).textContent;
  const a = +t('[data-role="top"]').replace(/\D/g, ''), b = +t('[data-role="bottom"]').replace(/\D/g, ''), op = t('[data-role="op"]');
  const n = op.includes('+') ? a + b : op.includes('×') ? a * b : op.includes('÷') ? a / b : a - b;
  const tap = sel => document.querySelector(sel).dispatchEvent(new Event('pointerdown', { bubbles: true }));
  for (const d of String(n)) tap(`[data-key="${d}"]`);
  tap('[data-key="submit"]');
});

// During a moment: taps reach the pad, and nothing Robo draws covers the problem, answer boxes or controls.
const momentCheck = page => page.evaluate(() => {
  const issues = [];
  const r = s => document.querySelector(s)?.getBoundingClientRect();
  const hit = (a, b) => a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const k = r('[data-key="5"]');
  const at = document.elementFromPoint(k.left + k.width / 2, k.top + k.height / 2);
  if (!document.querySelector('[data-key="5"]').contains(at)) issues.push('a tap on 5 does not reach the key');
  if (!document.querySelector('[data-moment]')) issues.push('no moment playing');
  const parts = [...document.querySelectorAll('[data-role="robo-moment"] :is(.robo-slot, .robo-words, .robo-fireworks, .robo-ball, .robo-goal)')]
    .map(e => e.getBoundingClientRect()).filter(b => b.width > 0);
  for (const [n, b] of [['problem', r('.problem')], ['answer', r('[data-role="answer"]')], ['bubble', r('[data-role="bubble"]:not(.empty)')],
    ['picture', r('.picture-host svg')], ['controls', r('.controls')]]) {
    if (parts.some(p => hit(p, b))) issues.push(`moment over ${n}`);
  }
  // Nothing above or below the lane (the scene's box). Robots' drawn bodies count too in scenes that don't rotate
  // them (a rotated box overstates the drawing; cartwheel/sway/rock/balance are checked by eye and by sums).
  const ROTATING = ['cartwheel', 'dance', 'light-show', 'ball-ride', 'header'];
  for (const scene of document.querySelectorAll('[data-role="robo-moment"] .robo-scene')) {
    const lane = scene.getBoundingClientRect();
    const sel = ROTATING.includes(scene.dataset.moment) ? '' : ', .robo-body-group';
    for (const e of scene.querySelectorAll(`:is(.robo-slot, .robo-words, .robo-fireworks, .robo-ball, .robo-goal${sel})`)) {
      const b = e.getBoundingClientRect();
      if (b.width > 0 && (b.top < lane.top - 1 || b.bottom > lane.bottom + 1)) {
        issues.push(`moment outside lane (${e.getAttribute('class')} ${Math.round(b.top - lane.top)}/${Math.round(b.bottom - lane.bottom)})`);
        break;
      }
    }
  }
  // Reduce Motion: only fades, appear/disappear and colour changes may run during a moment.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const still = ['robo-fade', 'robo-fade-in', 'robo-show', 'robo-hide', 'robo-ls-light', 'robo-ls-glow', 'robo-ls-rays', 'robo-pulse', 'robo-kick-glow'];
    const moving = [...new Set(document.getAnimations().map(x => x.animationName).filter(n => n && !still.includes(n)))];
    if (moving.length) issues.push(`moves under Reduce Motion: ${moving.join(', ')}`);
  }
  return issues;
});

for (const [name, w, h] of WORLD_ONLY || SHAPES_ONLY || BLOCKS_ONLY || NUMBERS_ONLY || FRIENDS_ONLY || STRATEGY_ONLY ? [] : views) {
  const issues = new Set();
  const add = (tag, list) => list.forEach(i => issues.add(`${i} [${tag}]`));
  const shot = (page, state) => page.screenshot({ path: `${OUT}/robo-${name}-${state}${RM ? '-rm' : ''}.png` });
  const snap = async (page, tag, expect = expectFor(name)) => add(tag, (await page.evaluate(measure, [undefined, expect])).issues);

  let { ctx, page, errors } = await open(name, w, h, roboFixtures.walk);
  await snap(page, 'thinking'); await shot(page, 'thinking');
  await page.dispatchEvent('[data-action="hint"]', 'pointerdown');
  await page.waitForTimeout(400);
  await snap(page, 'hint1');
  await page.dispatchEvent('[data-action="hint"]', 'pointerdown');
  await page.waitForTimeout(400);
  await snap(page, 'hint2'); await shot(page, 'hint');
  await page.setViewportSize({ width: h, height: w });
  await page.waitForTimeout(500);
  await snap(page, 'rotated', null); await shot(page, 'hint-rotated');
  await page.setViewportSize({ width: w, height: h });
  await page.waitForTimeout(500);
  await snap(page, 'rotated back');
  for (const d of '99') await page.dispatchEvent(`[data-key="${d}"]`, 'pointerdown');
  await page.dispatchEvent('[data-key="submit"]', 'pointerdown');
  await page.waitForTimeout(200);
  await snap(page, 'wrong'); await shot(page, 'wrong');
  add('errors', errors); await ctx.close();

  // Welcome: Robo says hello at its spot (or peeks in), covering nothing.
  ({ ctx, page, errors } = await open(name, w, h, roboFixtures.welcome));
  await page.waitForTimeout(500);
  const hello = await page.evaluate(() => [document.querySelector('[data-role="robo-bubble"]')?.textContent ?? '',
    document.querySelector('[data-role="moment-words"]')?.textContent ?? '']);
  if (!hello.some(t => t === "Welcome back, let's do some math!")) add('welcome', [`no welcome words (${hello.join(' | ')})`]);
  await snap(page, 'welcome'); await shot(page, 'welcome');
  add('errors', errors); await ctx.close();

  const days = [1, 3, 7, 12].map(n => [`day-${n}`, dayFixture(n), 1200]);
  for (const [moment, fixture, wait] of [['walk', roboFixtures.walk, 1600], ['high-five', roboFixtures.highFive, 1000], ['kick', roboFixtures.kick, 1500], ...days]) {
    ({ ctx, page, errors } = await open(name, w, h, fixture));
    await answerNow(page);
    await page.waitForTimeout(wait);
    add(moment, await momentCheck(page));
    await snap(page, moment);
    await shot(page, moment);
    if (moment === 'walk') {
      // Review Focus 2, mid-moment: rotating ends the moment, so there's never a stale walk or a second Robo.
      await page.setViewportSize({ width: h, height: w });
      await page.waitForTimeout(400);
      const left = await page.evaluate(() => document.querySelectorAll('[data-moment]').length);
      if (left) add('walk rotated', ['a moment is still playing after rotating']);
      await snap(page, 'walk rotated', null);
    }
    add('errors', errors); await ctx.close();
  }

  // Every celebration, forced with the dev-only ?roboRng (style k of n is (k + 0.5) / n), checked at ~40% and ~70%.
  const LEVEL_UPS = [['high-five', 2500], ['jump-together', 2800], ['pass', 3200], ['dance', 3200], ['tower', 3600],
    ['keepy-uppy', 3800], ['light-show', 3200], ['header', 3800], ['cartwheel', 3600]];
  const STARS = [['walk', 4000], ['walk-friend', 4000], ['dribble', 4000], ['hop', 4000], ['stop-wave', 4500], ['ball-ride', 4400], ['cartwheel', 3600]];
  const congaMs = n => Math.round(4000 * (w + 112 * (1 + 0.7 * (n - 1)) + 226) / (w + 338));
  const celebrations = [
    ...LEVEL_UPS.map(([style, ms], k) => [style, ms, roboFixtures.highFive, (k + 0.5) / 9]),
    ...STARS.map(([style, ms], k) => [style, ms, roboFixtures.walk, (k + 0.5) / 7]),
    ['conga', congaMs(2), { ...progressFor(1), total: 99 }, 0.5, 2],
    ['conga', congaMs(10), { ...progressFor(1), total: 899 }, 0.5, 10],
  ];
  for (const [style, fullMs, fixture, pick, robots] of celebrations) {
    const tag = robots ? `conga-${robots}` : `${fixture === roboFixtures.walk ? 'stars' : 'level'}-${style}`;
    ({ ctx, page, errors } = await open(name, w, h, fixture, `?roboRng=${pick}`));
    await answerNow(page);
    await page.waitForTimeout(50);
    const [moment, peeking, count] = await page.evaluate(() => [document.querySelector('[data-moment]')?.dataset.moment,
      document.querySelector('[data-role="robo"]').hidden, document.querySelectorAll('[data-role="robo-moment"] .robo-figure').length]);
    if (moment !== (peeking ? 'peek' : style)) add(tag, [`played ${moment}, not ${style}`]);
    if (robots && !peeking && count !== robots) add(tag, [`${count} robots, not ${robots}`]);
    const ms = peeking ? 2500 : fullMs;
    await page.waitForTimeout(0.4 * ms - 50);
    add(`${tag} 40%`, await momentCheck(page));
    await shot(page, `${tag}-40`);
    await page.waitForTimeout(0.3 * ms);
    add(`${tag} 70%`, await momentCheck(page));
    if (robots === 10) {
      // Review Focus 4: rotating mid-conga ends it like any moment.
      await page.setViewportSize({ width: h, height: w });
      await page.waitForTimeout(400);
      if (await page.evaluate(() => document.querySelectorAll('[data-moment]').length)) add('conga rotated', ['a moment is still playing after rotating']);
      await snap(page, 'conga rotated', null);
    }
    add('errors', errors); await ctx.close();
  }

  const ok = issues.size === 0;
  if (!ok) failures++;
  const list = [...issues];
  console.log(`robo-${name}`.padEnd(22), ok ? 'ok' : 'FAIL', ok ? '' : '\n    ' + list.slice(0, 8).join('\n    ') + (list.length > 8 ? `\n    …+${list.length - 8}` : ''));
}

// ---- Short lane: every celebration on the dev preview with a 56 px lane (the smallest momentSize gives), every
// animation stepped through 5%..95%: slots, balls, goal and (in scenes that don't rotate them) robots' drawn bodies
// stay inside the lane. The words are left out: their 3-line box is taller than a 56 px lane (a known, older issue).
if (!WORLD_ONLY && !SHAPES_ONLY && !BLOCKS_ONLY && !NUMBERS_ONLY && !FRIENDS_ONLY && !STRATEGY_ONLY) {
  const scenes = ['high-five', 'jump-together', 'pass', 'dance', 'tower', 'keepy-uppy', 'light-show', 'header', 'cartwheel',
    ...['walk', 'walk-friend', 'dribble', 'hop', 'stop-wave', 'ball-ride', 'cartwheel'].map(x => `stars-${x}`), 'conga-2', 'conga-10'];
  const ROTATING = ['cartwheel', 'dance', 'light-show', 'ball-ride', 'header'];
  const page = await (await browser.newContext({ viewport: { width: 810, height: 1080 } })).newPage();
  const issues = [];
  for (const m of scenes) {
    await page.goto(`${URL}/robo-preview.html?moment=${m}&size=56`);
    await page.waitForSelector('[data-moment]');
    const out = await page.evaluate(rotating => {
      const scene = document.querySelector('.robo-scene');
      const ms = Math.max(...document.getAnimations().map(a => (a.effect.getComputedTiming().endTime)).filter(Number.isFinite));
      const sel = rotating.includes(scene.dataset.moment) ? '' : ', .robo-body-group';
      const found = [];
      for (let f = 0.05; f < 1; f += 0.05) {
        for (const a of document.getAnimations()) { a.pause(); a.currentTime = f * ms; }
        const lane = scene.getBoundingClientRect();
        for (const e of scene.querySelectorAll(`:is(.robo-slot, .robo-ball, .robo-goal${sel})`)) {
          const b = e.getBoundingClientRect();
          const off = Math.max(lane.top - b.top, b.bottom - lane.bottom);
          if (b.width > 0 && off > 1) { found.push(`${e.getAttribute('class')} ${Math.round(off)}px out at ${Math.round(f * 100)}%`); break; }
        }
        if (found.length) break;
      }
      return found;
    }, ROTATING);
    issues.push(...out.map(o => `${m}: ${o}`));
  }
  if (issues.length) failures++;
  console.log('short-lane'.padEnd(22), issues.length ? 'FAIL\n    ' + issues.join('\n    ') : 'ok');
}

// ---- Robo's world (2026-11-14), per view in WORLD_VIEWS (her iPad, a landscape iPad, a phone):
// 1. Behind the math: a world fixture (day 4 practised, its pick spent, a few items) against the same fixture with no
//    items. The card sits behind the problem (contains it, under it) and the problem, answer, controls and keys don't
//    move or change size (within 1px). 2. The pick: the next right answer completes day 4 (practised 3, 9 right today,
//    no picks spent). It opens; Robo is hidden and the pad is inert under it; OK, the three kinds and the whole frame
//    are inside the viewport and every button is >= 44px; choose a kind (zone dims), tap the ground (ghost), switch
//    kind (ghost follows), rotate and back, OK places it; after the cheer the pick is gone, Robo is back and the pad
//    works. Screenshots: OUT/world-<view>-<state>.png.
const WORLD_VIEWS = ['ipad102-p', 'ipad102-p-tab', 'ipad102-l-tab', 'ip15'];
const WORLD_ITEMS = [
  { kind: 'mountain', area: 0, x: 190, y: 90 }, { kind: 'tree', area: 0, x: 60, y: 170 }, { kind: 'house', area: 0, x: 200, y: 230, friend: 'beep' },
  { kind: 'lake', area: 0, x: 120, y: 300 }, { kind: 'bush', area: 0, x: 40, y: 330 },
];
const worldFixture = items => ({ ...progressFor(1), total: 41,
  day: { date: TODAY, right: 0, days: 3, lastDone: YESTERDAY, practised: 3 }, world: { items, picksUsed: 1, offer: null } });
const pickFixture = { ...progressFor(1), total: 41,
  day: { date: TODAY, right: 9, days: 3, lastDone: YESTERDAY, practised: 3 }, world: { items: WORLD_ITEMS.slice(0, 3), picksUsed: 1, offer: null } };
const layoutBoxes = page => page.evaluate(() => {
  const box = e => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; };
  return Object.fromEntries([['problem', '.problem'], ['answer', '[data-role="answer"]'], ['controls', '.controls'],
    ...[...document.querySelectorAll('[data-key]')].map(k => [`key ${k.dataset.key}`, `[data-key="${k.dataset.key}"]`])]
    .map(([n, s]) => [n, box(document.querySelector(s))]));
});
// A tap in the frame at world coordinates (0..270, 0..360).
const tapWorld = async (page, x, y) => {
  const f = await page.locator('[data-role="pick-frame"]').boundingBox();
  await page.touchscreen.tap(f.x + x / 270 * f.width, f.y + y / 360 * f.height);
};
const tapEl = async (page, sel) => {
  const b = await page.locator(sel).boundingBox();
  await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
};
const answerText = page => page.$eval('[data-role="answer"]', e => e.textContent.replace(/\s/g, ''));
// Everything the pick shows fits on screen, every button is a finger's size and takes its own tap.
const pickCheck = page => page.evaluate(() => {
  const issues = [];
  const pick = document.querySelector('[data-role="pick"]');
  if (!pick) return ['no pick'];
  const inside = (n, b) => { if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) issues.push(`${n} off-screen`); };
  const frame = document.querySelector('[data-role="pick-frame"]').getBoundingClientRect();
  inside('frame', frame);
  const kinds = [...document.querySelectorAll('[data-role="pick-kind"]')];
  if (kinds.length !== 3) issues.push(`${kinds.length} kinds, not 3`);
  for (const b of [...kinds, document.querySelector('[data-role="pick-ok"]')]) {
    const n = b.dataset.kind ?? 'OK', r = b.getBoundingClientRect();
    inside(n, r);
    if (r.width < 44 || r.height < 44) issues.push(`${n} ${Math.round(r.width)}x${Math.round(r.height)} < 44`);
    if (r.top < frame.bottom - 1) issues.push(`${n} over the frame`);
    const at = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (!b.contains(at)) issues.push(`a tap on ${n} does not reach it`);
  }
  const de = document.documentElement;
  if (de.scrollHeight > innerHeight + 1 || de.scrollWidth > innerWidth + 1) issues.push('page scrolls');
  const robo = document.querySelector('[data-role="robo"]');
  if (robo && !robo.hidden && getComputedStyle(robo).visibility !== 'hidden') issues.push('the real Robo shows under the pick');
  return issues;
});
// RM=1: nothing in the pick moves (no fade in, no pop on the chosen kind). Run right after it opens and right after a choice.
const pickStill = page => page.evaluate(() => {
  const pick = document.querySelector('[data-role="pick"]');
  if (!pick || !matchMedia('(prefers-reduced-motion: reduce)').matches) return [];
  const moving = document.getAnimations().filter(a => pick.contains(a.effect?.target)).map(a => a.animationName ?? 'transition');
  return moving.length ? [`moves under Reduce Motion: ${[...new Set(moving)].join(', ')}`] : [];
});

// Robo at the world's scale (2026-11-15): runs in the page during a world celebration. Takes [items, moment, rm] and returns
// { out: issues, stats }. The frame is read off the front picture (same top and height as the sharp world, 3:4).
// Robo's boxes (the .robo-slot rects) stay inside the viewport (the 20-star walk and the conga walk in from the sides, so only
// the day scene, which stands still, is held to the left and right; all are held to the top and bottom), his height is >= 20px (the floor) and smaller than a house door at his depth, except
// where the 20px floor made him taller than the scale would (then it is only held to the floor); the words stay on screen;
// a house nearer than his feet may cover him but never more than 60% of his box.
const smallRoboCheck = ([items, moment, rm]) => {
  const out = [];
  const img = document.querySelector('[data-role="world-front"]');
  if (!img || img.hidden) return { out: ['no front picture'], stats: {} };
  const fr = img.getBoundingClientRect(), fh = fr.height, fw = fh * 270 / 360, ftop = fr.top, fleft = fr.left + (fr.width - fw) / 2;
  const slots = [...document.querySelectorAll('[data-role="robo-moment"] .robo-slot')];
  if (!slots.length) return { out: ['no Robo in the scene'], stats: {} };
  const rects = slots.map(e => e.getBoundingClientRect());
  const hMax = Math.max(...slots.map(e => e.offsetHeight));
  const hOf = y => 0.4 + 0.75 * (y - 90) / 270;
  const feet = Math.max(...rects.map(b => b.bottom));
  const feetY = (feet - ftop) / fh * 360, k = fw / 270;
  if (rects.some(b => b.top < -1 || b.bottom > innerHeight + 1)) out.push('a robot is above or below the screen');
  if (moment === 'day' && rects.some(b => b.left < -1 || b.right > innerWidth + 1)) out.push('a robot is off the side of the screen');
  if (hMax < 19) out.push(`Robo is ${hMax}px, under the 20px floor`);
  const raw = 24 * hOf(feetY) * k, door = 28 * hOf(feetY) * k;
  const floored = raw < 20;
  if (!floored && !(hMax < door)) out.push(`Robo ${hMax}px is not smaller than a door ${door.toFixed(1)}px at his depth`);
  if (!rm && (moment === 'day' || document.querySelector('[data-role="robo-moment"] .robo-stay'))) for (const wd of document.querySelectorAll('[data-role="robo-moment"] [class*="words"]')) {
    const b = wd.getBoundingClientRect();
    if (b.width && (b.left < -1 || b.right > innerWidth + 1 || b.top < -1 || b.bottom > innerHeight + 1)) out.push(`words off-screen (left ${Math.round(b.left)}, right ${Math.round(b.right)}, top ${Math.round(b.top)})`);
  }
  // A nearer house covers his legs, not all of him.
  const covers = [];
  for (const it of items.filter(i => i.kind === 'house' && i.y > feetY)) {
    const sc = hOf(it.y) * k;
    const cx = fleft + it.x * k, by = ftop + it.y / 360 * fh;
    const house = { l: cx - 30 * sc, r: cx + 30 * sc, t: by - 64 * sc, b: by };
    for (const b of rects) {
      const ow = Math.min(b.right, house.r) - Math.max(b.left, house.l), oh = Math.min(b.bottom, house.b) - Math.max(b.top, house.t);
      if (ow > 0 && oh > 0) { const f = ow * oh / (b.width * b.height); covers.push(+f.toFixed(2)); if (f > 0.6) out.push(`a house covers ${Math.round(f * 100)}% of Robo`); }
    }
  }
  return { out, stats: { hMax, raw: +raw.toFixed(1), door: +door.toFixed(1), floored, feetY: Math.round(feetY), covers: Math.max(0, ...covers) } };
};

for (const [name, w, h] of SHAPES_ONLY || BLOCKS_ONLY || NUMBERS_ONLY || FRIENDS_ONLY || STRATEGY_ONLY ? [] : views.filter(([n]) => WORLD_VIEWS.includes(n))) {
  const issues = new Set();
  const add = (tag, list) => list.forEach(i => issues.add(`${i} [${tag}]`));
  const shot = (page, state) => page.screenshot({ path: `${OUT}/world-${name}-${state}${RM ? '-rm' : ''}.png` });

  // 1. Behind the math.
  let { ctx, page, errors } = await open(name, w, h, worldFixture([]));
  const plain = await layoutBoxes(page);
  if (!(await page.$eval('[data-role="world-bg"]', e => e.hidden))) add('no world', ['world shows with no items']);
  await shot(page, 'none');
  add('errors', errors); await ctx.close();
  ({ ctx, page, errors } = await open(name, w, h, worldFixture(WORLD_ITEMS)));
  const withWorld = await layoutBoxes(page);
  for (const [n, a] of Object.entries(plain)) {
    const b = withWorld[n];
    if (!b) { add('world', [`${n} missing`]); continue; }
    if (a.some((v, i) => Math.abs(v - b[i]) > 1)) add('world', [`${n} moved ${a.map(Math.round)} -> ${b.map(Math.round)}`]);
  }
  add('world', await page.evaluate(() => {
    const out = [];
    if (!document.querySelector('.app').hasAttribute('data-world')) out.push('no data-world');
    if (document.querySelector('[data-role="world-bg"]').hidden) out.push('world-bg hidden');
    const card = document.querySelector('[data-role="world-card"]').getBoundingClientRect();
    const p = document.querySelector('.problem').getBoundingClientRect();
    if (card.left > p.left + 1 || card.top > p.top + 1 || card.right < p.right - 1 || card.bottom < p.bottom - 1) out.push('card does not hold the problem');
    if (card.top < document.querySelector('.topbar').getBoundingClientRect().bottom - 1) out.push('card over topbar');
    const at = document.elementFromPoint(p.left + p.width / 2, p.top + p.height / 2);
    if (at?.closest('[data-role="world-card"], [data-role="world-bg"]')) out.push('card or world over the problem');
    const k = document.querySelector('[data-key="5"]').getBoundingClientRect();
    if (!document.querySelector('[data-key="5"]').contains(document.elementFromPoint(k.left + k.width / 2, k.top + k.height / 2))) out.push('a tap on 5 does not reach the key');
    return out;
  }));
  add('world', (await page.evaluate(measure, [undefined, expectFor(name)])).issues);
  await shot(page, 'bg');
  await page.dispatchEvent('[data-action="hint"]', 'pointerdown');
  await page.waitForTimeout(400);
  add('world hint', (await page.evaluate(measure, [undefined, expectFor(name)])).issues);
  await shot(page, 'bg-hint');
  add('errors', errors); await ctx.close();

  // 2. The pick.
  ({ ctx, page, errors } = await open(name, w, h, pickFixture));
  await answerNow(page);
  try { await page.waitForSelector('[data-role="pick"]', { timeout: 8000 }); } catch { add('pick', ['the pick did not open']); }
  if (await page.$('[data-role="pick"]')) {
    add('pick opening', await pickStill(page));
    await page.waitForTimeout(500);
    const before = await answerText(page);
    add('pick open', await pickCheck(page));
    await shot(page, 'pick');
    // The pad and keys are inert under it.
    const k5 = await page.evaluate(() => { const b = document.querySelector('[data-key="5"]').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await page.touchscreen.tap(...k5);
    await page.keyboard.press('3');
    if ((await answerText(page)) !== before) add('pick', ['the answer changed under the pick']);
    const kinds = await page.$$eval('[data-role="pick-kind"]', bs => bs.map(b => b.dataset.kind));
    const ground = kinds.filter(k => k !== 'mountain');
    await tapEl(page, `[data-role="pick-kind"][data-kind="${ground[0]}"]`);
    add('pick choosing', await pickStill(page));
    await page.waitForTimeout(300);
    const dims = await page.$$eval('[data-role="pick-dim"]', d => d.length);
    if (dims !== 4) add('pick chosen', [`${dims} dim zones, not 4`]);
    if (!(await page.$eval('[data-role="pick-ok"]', b => b.disabled))) add('pick chosen', ['OK enabled before a spot']);
    await tapWorld(page, 135, 250);
    await page.waitForTimeout(200);
    const ghost = () => page.evaluate(() => { const g = document.querySelector('[data-role="pick-ghost"]'); return g ? g.dataset.kind : null; });
    if ((await ghost()) !== ground[0]) add('pick ghost', [`ghost is ${await ghost()}, not ${ground[0]}`]);
    if (await page.$eval('[data-role="pick-ok"]', b => b.disabled)) add('pick ghost', ['OK still disabled']);
    add('pick ghost', await pickCheck(page));
    await shot(page, 'ghost');
    // Switching the choice before OK: the ghost follows.
    await tapEl(page, `[data-role="pick-kind"][data-kind="${ground[1]}"]`);
    await page.waitForTimeout(300);
    if ((await ghost()) !== ground[1]) add('pick switch', [`ghost is ${await ghost()}, not ${ground[1]}`]);
    await shot(page, 'switched');
    // Rotating while it is open keeps it whole and keeps the ghost.
    await page.setViewportSize({ width: h, height: w });
    await page.waitForTimeout(500);
    add('pick rotated', await pickCheck(page));
    if ((await ghost()) !== ground[1]) add('pick rotated', ['ghost lost']);
    await shot(page, 'rotated');
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(500);
    add('pick rotated back', await pickCheck(page));
    const pickRect = await page.$eval('.pick-scene', e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    await tapEl(page, '[data-role="pick-ok"]');
    await page.waitForTimeout(400);
    const cheer = await page.evaluate(() => [document.querySelector('[data-role="pick-words"]').textContent,
      document.querySelector('[data-role="pick-frame"]').dataset.placed, document.querySelectorAll('[data-role="pick-dim"]').length]);
    if (cheer[1] !== ground[1]) add('pick ok', [`placed ${cheer[1]}, not ${ground[1]}`]);
    if (cheer[2]) add('pick ok', ['dim zones still showing']);
    await shot(page, 'cheer');
    const saved = await page.evaluate(key => JSON.parse(localStorage.getItem(key)).world, SAVED_KEY);
    if (saved.items.length !== 4 || saved.items[3].kind !== ground[1] || saved.picksUsed !== 2 || saved.offer !== null) add('pick ok', [`saved ${JSON.stringify(saved)}`]);
    try { await page.waitForSelector('[data-role="pick"]', { state: 'detached', timeout: 5000 }); } catch { add('pick done', ['the pick did not close']); }
    // A house just placed gets its move-in at once (2026-12-14; beep already lives in WORLD_ITEMS' house): let a friend move in.
    if (ground[1] === 'house') {
      try {
        await page.waitForSelector('[data-role="movein-friend"]', { timeout: 2000 });
        await tapEl(page, '[data-role="movein-friend"] >> nth=0');
        await tapEl(page, '[data-role="movein-ok"]');
        await page.waitForSelector('[data-role="movein"]', { state: 'detached', timeout: 5000 });
      } catch (e) { add('pick done', [`no move-in after placing a house (${e.message.split('\n')[0]})`]); }
    }
    await page.waitForTimeout(400);
    add('pick done', (await page.evaluate(measure, [undefined, expectFor(name)])).issues);
    await shot(page, 'after');
    // One frame: the blurred world behind the math is exactly where the pick drew it (what she placed stays put).
    const bgRect = await page.$eval('[data-role="world-bg"] img', e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    if (bgRect.some((v, i) => Math.abs(v - pickRect[i]) > 1)) add('frame', [`background ${bgRect.map(Math.round)} differs from the pick's ${pickRect.map(Math.round)}`]);
    const now = await answerText(page);
    await page.dispatchEvent('[data-key="2"]', 'pointerdown');
    if ((await answerText(page)) === now) add('pick done', ['the pad does nothing after the pick']);
  }
  add('errors', errors); await ctx.close();

  // 3. Celebrations in her world: the math slides away, the scene plays big in the sharp world, » is the only way out.
  const celebrations = [
    ['stars', { ...progressFor(1), total: 19, day: { date: TODAY, right: 0, days: 3, lastDone: YESTERDAY, practised: 3 }, world: { items: WORLD_ITEMS, picksUsed: 1, offer: null } }, '?roboRng=0', 'walk'],
    ['conga', { ...progressFor(1), total: 99, day: { date: TODAY, right: 0, days: 3, lastDone: YESTERDAY, practised: 3 }, world: { items: WORLD_ITEMS, picksUsed: 1, offer: null } }, '', 'conga'],
    ['day', { ...progressFor(1), total: 41, day: { date: TODAY, right: 9, days: 2, lastDone: YESTERDAY, practised: 2 }, world: { items: WORLD_ITEMS, picksUsed: 1, offer: null } }, '', 'day'],
  ];
  for (const [label, fixture, query, moment] of celebrations) {
    ({ ctx, page, errors } = await open(name, w, h, fixture, query));
    const before = await layoutBoxes(page);
    const t0 = Date.now();
    await answerNow(page);
    try { await page.waitForSelector('.app[data-world-moment]', { timeout: 4000 }); } catch { add(label, ['the math never slid away']); await ctx.close(); continue; }
    try { await page.waitForSelector('[data-moment="' + moment + '"]', { timeout: 4000 }); } catch { add(label, ['no ' + moment + ' scene']); await ctx.close(); continue; }
    const tScene = Date.now();
    await page.waitForTimeout(250);
    await shot(page, 'cel-' + label);
    add(label, await page.evaluate(([RMFLAG, LABEL]) => {
      const out = [];
      const r = s => document.querySelector(s)?.getBoundingClientRect();
      const stage = r('.stage'), controls = r('.controls'), skip = r('[data-role="world-skip"]');
      if (!RMFLAG) {
        if (stage.bottom > 1) out.push('the problem is still on screen');
        if (controls.top < innerHeight - 1) out.push('the keys are still on screen');
      } else if (getComputedStyle(document.querySelector('.stage')).transform !== 'none') out.push('moves under Reduce Motion');
      if (!document.querySelector('[data-role="world-bg"]').hasAttribute('data-focus')) out.push('the world is not in focus');
      if (!skip || skip.width < 44 || skip.height < 44) out.push('the » is smaller than 44px');
      else if (skip.right < innerWidth - 120 || skip.top > 120) out.push('the » is not in the top right');
      return out;
    }, [RM, label]));
    // Robo is house-door sized now (no longer 30% of the height): see smallRoboCheck.
    add(label, (await page.evaluate(smallRoboCheck, [fixture.world.items, moment, RM])).out);
    // A tap in the middle of the screen (the world) does nothing.
    await page.touchscreen.tap(w / 2, h / 2);
    await page.waitForTimeout(200);
    if (!(await page.$('.app[data-world-moment]'))) add(label, ['a tap on the world ended it']);
    // » ends it and the math is back, keys and controls exactly where they were.
    const sk = await page.locator('[data-role="world-skip"]').boundingBox();
    await page.touchscreen.tap(sk.x + sk.width / 2, sk.y + sk.height / 2);
    try { await page.waitForSelector('.app[data-world-moment]', { state: 'detached', timeout: 1500 }); } catch { add(label, ['» did not bring the math back']); }
    await page.waitForTimeout(700);
    const after = await layoutBoxes(page);
    for (const [n, a] of Object.entries(before)) if ((n === 'controls' || n.startsWith('key ')) && a.some((v, i) => Math.abs(v - after[n][i]) > 1)) add(label, [n + ' moved after the math came back']);
    // Robo is placed from the keys' rect: after the math is back he stands on screen (not measured mid-slide, off the bottom).
    const rb = await page.$eval('[data-role="robo"]', e => { const r = e.getBoundingClientRect(); return { hidden: e.hidden || getComputedStyle(e).visibility === 'hidden', bottom: r.bottom, top: r.top, h: innerHeight }; });
    if (!rb.hidden && (rb.bottom > rb.h + 1 || rb.top < -1)) add(label, ['Robo is off-screen after the math came back (top ' + Math.round(rb.top) + ')']);
    if ((Date.now() - t0) > 8000) add(label, ['the whole thing took more than 8 s']);
    add(label + ' errors', errors); await ctx.close();
  }
  // The conga plays out in full: nothing longer than 6 s, and the whole line has crossed by the end.
  ({ ctx, page, errors } = await open(name, w, h, celebrations[1][1]));
  await answerNow(page);
  await page.waitForSelector('[data-moment="conga"]', { timeout: 4000 });
  const c0 = Date.now();
  try { await page.waitForSelector('[data-moment="conga"]', { state: 'detached', timeout: 8000 }); } catch { add('conga', ['never ended']); }
  if (Date.now() - c0 > 6400) add('conga', ['the conga took ' + (Date.now() - c0) + ' ms (cap 6000)']);
  await page.waitForTimeout(800);
  if (await page.$('.app[data-world-moment]')) add('conga', ['the math did not come back']);
  add('errors', errors); await ctx.close();

  const ok = issues.size === 0;
  if (!ok) failures++;
  const list = [...issues];
  console.log(`world-${name}`.padEnd(22), ok ? 'ok' : 'FAIL', ok ? '' : '\n    ' + list.slice(0, 8).join('\n    ') + (list.length > 8 ? `\n    …+${list.length - 8}` : ''));
}

// ---- Robo in scale (2026-11-15): three worlds x stars/conga/day on an iPad portrait, an iPad landscape and a phone
// landscape (ip15-land, where robotH is floored at 20px by an accepted ruling, so there only the floor and the screen are held,
// not "smaller than the door"). Each is sampled twice (just after the scene opens and ~1.2 s on) with smallRoboCheck.
const SCALE_VIEWS = ['ipad102-p', 'ipad102-l-tab', 'ip15-land'];
const SCALE_WORLDS = {
  'one-tree': [{ kind: 'tree', area: 0, x: 60, y: 170 }],
  'bottom-house': [{ kind: 'house', area: 0, x: 135, y: 355, friend: 'beep' }, { kind: 'mountain', area: 0, x: 190, y: 90 }],
  crowded: [
    { kind: 'mountain', area: 0, x: 80, y: 90 }, { kind: 'mountain', area: 0, x: 200, y: 90 },
    { kind: 'house', area: 0, x: 60, y: 200, friend: 'beep' }, { kind: 'house', area: 0, x: 200, y: 250, friend: 'boom' },
    { kind: 'house', area: 0, x: 120, y: 330, friend: 'room' },
    { kind: 'tree', area: 0, x: 30, y: 280 }, { kind: 'tree', area: 0, x: 240, y: 330 }, { kind: 'tree', area: 0, x: 170, y: 190 },
    { kind: 'bush', area: 0, x: 60, y: 340 }, { kind: 'bush', area: 0, x: 220, y: 200 }, { kind: 'lake', area: 0, x: 120, y: 280 },
  ],
};
const SCALE_MOMENTS = [
  ['stars', 19, '?roboRng=0', 'walk', { right: 0, days: 3, practised: 3 }],
  ['conga', 99, '', 'conga', { right: 0, days: 3, practised: 3 }],
  ['day', 41, '', 'day', { right: 9, days: 2, practised: 2 }],
];
for (const [name, w, h] of SHAPES_ONLY || BLOCKS_ONLY || NUMBERS_ONLY || FRIENDS_ONLY || STRATEGY_ONLY ? [] : views.filter(([n]) => SCALE_VIEWS.includes(n))) {
  const issues = new Set();
  const stats = [];
  for (const [wname, items] of Object.entries(SCALE_WORLDS)) {
    for (const [label, total, query, moment, day] of SCALE_MOMENTS) {
      const tag = `${wname} ${label}`;
      const fixture = { ...progressFor(1), total, day: { date: TODAY, lastDone: YESTERDAY, ...day }, world: { items, picksUsed: 1, offer: null } };
      const { ctx, page, errors } = await open(name, w, h, fixture, query);
      await answerNow(page);
      try { await page.waitForSelector(`[data-moment="${moment}"]`, { timeout: 8000 }); } catch { issues.add(`no ${moment} scene [${tag}]`); await ctx.close(); continue; }
      for (const [i, wait] of [[0, 250], [1, 1200]]) {
        await page.waitForTimeout(wait);
        if (!(await page.$(`[data-moment="${moment}"]`))) break;
        const r = await page.evaluate(smallRoboCheck, [items, moment, RM]);
        r.out.forEach(m => issues.add(`${m} [${tag} t${i}]`));
        if (i === 0) stats.push(`${tag}: ${JSON.stringify(r.stats)}`);
        if (i === 0 || wname === 'bottom-house') await page.screenshot({ path: `${OUT}/scale-${name}-${wname}-${label}-${i}${RM ? '-rm' : ''}.png` });
      }
      errors.forEach(m => issues.add(`${m} [${tag} errors]`));
      await ctx.close();
    }
  }
  const ok = issues.size === 0;
  if (!ok) failures++;
  console.log(`scale-${name}`.padEnd(22), ok ? 'ok' : 'FAIL', ok ? '' : '\n    ' + [...issues].slice(0, 20).join('\n    '));
  if (process.env.STATS) console.log('    ' + stats.join('\n    '));
}

// ---- Blank shapes (2026-11-22): `6 + [ ] = 10` and its kin, per view in WORLD_VIEWS (her iPad both ways, a landscape iPad, a phone).
// Fixture: addition level 4 (so every stage's numbers are allowed), only addition unlocked, no welcome, shapes.addition at stage
// 1, 2 and 3 in turn (still calibrating, so every problem is exactly that stage), ?shapeShare=1 (every addition problem is a blank).
// Per stage x seed (a different first Date.now each, so a different problem): fresh, hint 1, rotated mid-hint and back, hint 2 (and
// any further hint until the button stops), Pass (and the answer shown). Each state runs measure() (problem, answer, bubble, picture,
// controls, Robo against each other and the screen) plus blankCheck (the sum fits its box: one line, parts not overlapping, boxes
// inside it, a box and a digit big enough, the shape belongs to the stage). SHAPE_SEEDS=n sets the seeds per stage (default 24: stage 2 has three shapes, 8 seeds never drew flipped).
// Screenshots: OUT/shapes-<view>-s<stage>-<state>.png (first seed only).
const SHAPE_SEEDS = +(process.env.SHAPE_SEEDS ?? 24);
// 2026-11-23: subtraction too. SHAPES_OP=+ | - | both (default both) picks the operation(s); each op has its own fixture (only that op
// unlocked at arithmetic level 4, shapes.<op>.level = stage), so only that op's problems appear. Shape tables mirror src/core/shapeTables.ts.
const SHAPES_OP = process.env.SHAPES_OP ?? 'both';
const SHAPE_OPS = SHAPES_OP === 'both' ? ['+', '-'] : [SHAPES_OP];
const OP_NAME = { '+': 'addition', '-': 'subtraction' };
const STAGE_SHAPES = {
  '+': { 1: ['missing-b'], 2: ['missing-a', 'flipped', 'balance'], 3: ['missing-b', 'missing-a'] },
  '-': { 1: ['missing-b'], 2: ['missing-a', 'flipped'], 3: ['missing-b', 'missing-a'] },
};
const shapeFixture = (op, stage) => ({ ...progressFor(1), unlocked: op === '+' ? ['addition'] : ['addition', 'subtraction'], welcome: null, total: 41,
  // Loading insists addition is unlocked, and a running welcome would switch blanks off, so for subtraction addition stays in the mix at
  // level 9 (review share only) and the seed loop below skips any seed whose first problem isn't subtraction.
  addition: { level: op === '+' ? 4 : 9, window: [], calibrationLeft: 0 }, subtraction: { level: 4, window: [], calibrationLeft: 0 },
  shapes: { addition: { level: 1, window: [], calibrationLeft: 10 }, subtraction: { level: 1, window: [], calibrationLeft: 10 },
    [OP_NAME[op]]: { level: stage, window: [], calibrationLeft: 10 } } });
const blankCheck = ([stage, op, tables]) => {
  const out = [];
  const prob = document.querySelector('.problem'), line = document.querySelector('.blank-line');
  if (!prob?.classList.contains('blank-problem') || !line) return ['not a blank problem'];
  const shape = prob.dataset.shape;
  const pr = prob.getBoundingClientRect(), lr = line.getBoundingClientRect();
  if (lr.left < pr.left - 1 || lr.right > pr.right + 1 || lr.top < pr.top - 1 || lr.bottom > pr.bottom + 1) out.push('the sum spills out of the problem box');
  if (line.scrollWidth > line.clientWidth + 1) out.push(`the sum is wider than its line ${line.scrollWidth}>${line.clientWidth}`);
  if (lr.left < -1 || lr.right > innerWidth + 1) out.push('the sum is off-screen x');
  const parts = [...line.children].map(e => e.getBoundingClientRect());
  const tops = parts.map(b => b.top);
  if (Math.max(...tops) - Math.min(...tops) > Math.max(...parts.map(b => b.height)) * 0.75) out.push('the sum wraps to more than one line');
  for (let i = 1; i < parts.length; i++) if (parts[i].left < parts[i - 1].right - 1) out.push(`part ${i} overlaps part ${i - 1}`);
  const answer = document.querySelector('[data-role="answer"]'), ar = answer.getBoundingClientRect();
  if (ar.left < lr.left - 1 || ar.right > lr.right + 1) out.push('the answer boxes are outside the sum');
  const cells = [...answer.querySelectorAll('.cell')].map(c => c.getBoundingClientRect());
  if (!cells.length) out.push('no answer boxes');
  if (cells.some(c => c.height < 38 || c.width < 20)) out.push(`a box is ${Math.round(Math.min(...cells.map(c => c.width)))}x${Math.round(Math.min(...cells.map(c => c.height)))}`);
  const term = line.querySelector('.term');
  if (term && parseFloat(getComputedStyle(term).fontSize) < 20) out.push(`digits are ${getComputedStyle(term).fontSize}`);
  // The op as the view draws it (the minus sign is U+2212), not as the fixture asked for it.
  const sign = document.querySelector('[data-role="op"]')?.textContent.trim();
  const domOp = sign === '\u2212' ? '-' : sign === '+' ? '+' : sign;
  if (domOp !== op) out.push(`problem op "${sign}" is not "${op === '-' ? '\u2212' : op}"`);
  const stageShapes = tables[domOp]?.[stage] ?? [];
  if (!stageShapes.includes(shape)) out.push(`shape ${shape} is not a stage ${stage} shape for ${domOp}`);
  if (stage === 3 && !(+prob.dataset.a >= 10 || +prob.dataset.b >= 10)) out.push('stage 3 has no two-digit number');
  return out;
};
const shapesSeen = {};
for (const op of WORLD_ONLY || BLOCKS_ONLY || NUMBERS_ONLY || FRIENDS_ONLY || STRATEGY_ONLY ? [] : SHAPE_OPS) for (const [name, w, h] of views.filter(([n]) => WORLD_VIEWS.includes(n))) {
  const tag0 = op === '+' ? '' : 'sub-';
  const issues = new Set();
  const add = (tag, list) => list.forEach(i => issues.add(`${i} [${tag}]`));
  for (const stage of [1, 2, 3]) {
    for (let seed = 1; seed <= SHAPE_SEEDS; seed++) {
      let { ctx, page, errors } = await open(name, w, h, shapeFixture(op, stage), '?shapeShare=1', seed * 7919);
      // Subtraction: addition is still in the mix (rarely); a different first Date.now gives another first problem.
      for (let k = 1; op === '-' && k < 40 && (await page.$eval('[data-role="op"]', e => e.textContent.trim()).catch(() => '')) !== '\u2212'; k++) {
        await ctx.close();
        ({ ctx, page, errors } = await open(name, w, h, shapeFixture(op, stage), '?shapeShare=1', seed * 7919 + k * 104729));
      }
      const tagOf = s => `s${stage} seed ${seed} ${s}`;
      const shot = state => seed === 1 ? page.screenshot({ path: `${OUT}/shapes-${tag0}${name}-s${stage}-${state.replace(/ /g, '-')}.png` }) : null;
      const snap = async (state, expect = expectFor(name)) => {
        add(tagOf(state), (await page.evaluate(measure, [undefined, expect])).issues);
        add(tagOf(state), await page.evaluate(blankCheck, [stage, op, STAGE_SHAPES]));
        await shot(state);
      };
      const shape = await page.$eval('.problem', e => e.dataset.shape ?? 'none');
      (shapesSeen[`${op} ${name} s${stage}`] ??= new Set()).add(shape);
      await snap('fresh');
      let hints = 0;
      for (; hints < 6; hints++) {
        if (await page.$eval('[data-action="hint"]', b => b.disabled)) break;
        await page.dispatchEvent('[data-action="hint"]', 'pointerdown');
        await page.waitForTimeout(400);
        await snap(`hint${hints + 1}`);
        if (hints === 0) {
          // A rotation mid-hint: the sum, its boxes and the hint still fit, then back where it was.
          await page.setViewportSize({ width: h, height: w });
          await page.waitForTimeout(500);
          await snap('rotated', null);
          await page.setViewportSize({ width: w, height: h });
          await page.waitForTimeout(500);
          await snap('rotated back');
        }
      }
      if (hints < 1) add(tagOf('hints'), ['no hint available']);
      // Hints stop one step short: they never put the answer's digits in the boxes.
      const shown = await page.$eval('[data-role="answer"]', e => e.textContent.replace(/\s/g, ''));
      if (shown) add(tagOf('hints'), [`a hint filled the boxes with "${shown}"`]);
      await page.dispatchEvent('[data-action="pass"]', 'pointerdown');
      await page.waitForTimeout(400);
      await snap('passing');
      for (let i = 0; i < 12 && !(await page.$('[data-action="next"]')); i++) await page.dispatchEvent('[data-role="bubble"]', 'pointerdown');
      await page.waitForTimeout(300);
      await snap('passed');
      add(tagOf('errors'), errors); await ctx.close();
    }
  }
  // Every shape of every stage must have been played (a seed count too low to draw them all fails, instead of passing quietly).
  for (const st of [1, 2, 3]) for (const sh of STAGE_SHAPES[op][st]) if (!shapesSeen[`${op} ${name} s${st}`].has(sh)) issues.add(`shape ${sh} never drawn in ${op} stage ${st}; raise SHAPE_SEEDS [coverage]`);
  const ok = issues.size === 0;
  if (!ok) failures++;
  const list = [...issues];
  const seen = [1, 2, 3].map(s => `s${s}:${[...shapesSeen[`${op} ${name} s${s}`]].join('/')}`).join(' ');
  console.log(`shapes-${tag0}${name}`.padEnd(22), ok ? 'ok' : 'FAIL', seen, ok ? '' : '\n    ' + list.slice(0, 12).join('\n    ') + (list.length > 12 ? `\n    …+${list.length - 12}` : ''));
}

// ---- Block problems (2026-11-23): add/sub drawn as base-ten blocks, per view in WORLD_VIEWS and op (BLOCKS_OP=+|-|both, default both).
// Fixture: the op at arithmetic level 6 (so every block stage's numbers are allowed; the stage cap is ceil(level / 2)), blocks.<op> at
// stage 1, 2 and 3 in turn (calibrating, so every problem is exactly that stage), ?blockShare=1&shapeShare=0 (every add/sub problem is
// blocks). The form is random: seeds are opened until each of the three forms has BLOCK_SEEDS problems (default 6). Each state runs
// measure() plus blockCheck (the question's groups, sign, = and answer boxes inside the stage and not overlapping; typed: boxes >= 38px;
// tap forms: three choices, side by side with equal tops, inside the controls, below the Hint/Pass row, each picture inside its
// button, the pad hidden). Per problem: fresh and hint 1 (tap forms: exactly one picture dimmed, never the right one, and it looks faded,
// not like a wrong tap). The first problem of each stage x form also: tap forms rotate and back with the choices showing, then a wrong tap
// (red, no answer) and the right tap (green); the typed form Passes (ghost digits in the boxes). Finally (per view) a celebration from a
// right answer must keep playing when the next problem goes between the pad and the choices.
// Screenshots: OUT/blocks-[sub-]<view>-s<stage>-<form>-<state>.png (first problem of each stage x form), blocks-<view>-cel-<from>-<to>.png.
const BLOCK_SEEDS = +(process.env.BLOCK_SEEDS ?? 6);
const BLOCKS_OP = process.env.BLOCKS_OP ?? 'both';
const BLOCK_OPS = BLOCKS_OP === 'both' ? ['+', '-'] : [BLOCKS_OP];
const BLOCK_FORMS = ['blocks-number', 'blocks-blocks', 'number-blocks'];
const isTapForm = f => f === 'blocks-blocks' || f === 'number-blocks';
const blockFixture = (op, stage, extra = {}) => ({ ...progressFor(1), unlocked: op === '+' ? ['addition'] : ['addition', 'subtraction'], welcome: null, total: 41,
  // As for shapes: subtraction needs addition unlocked too, so addition stays in the mix at level 9 and the loop below skips its problems.
  addition: { level: op === '+' ? 6 : 9, window: [], calibrationLeft: 0 }, subtraction: { level: 6, window: [], calibrationLeft: 0 },
  blocks: { addition: { level: 1, window: [], calibrationLeft: 10 }, subtraction: { level: 1, window: [], calibrationLeft: 10 },
    [OP_NAME[op]]: { level: stage, window: [], calibrationLeft: 10 } }, ...extra });
const BLOCK_QUERY = '?blockShare=1&shapeShare=0';
const blockNow = page => page.evaluate(() => {
  const p = document.querySelector('.block-problem');
  if (!p) return null;
  const a = +p.dataset.a, b = +p.dataset.b;
  return { form: p.dataset.form, op: p.dataset.op, a, b, answer: p.dataset.op === '-' ? a - b : a + b };
});
const blockCheck = ([op, form]) => {
  const out = [];
  const isTap = f => f === 'blocks-blocks' || f === 'number-blocks'; // runs in the page: no outside helpers
  const r = e => e.getBoundingClientRect();
  const inside = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
  const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const view = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  const prob = document.querySelector('.block-problem');
  if (!prob) return { out: ['not a block problem'] };
  if (prob.dataset.form !== form) out.push(`form ${prob.dataset.form} is not ${form}`);
  if (prob.dataset.op !== op) out.push(`op ${prob.dataset.op} is not ${op}`);
  const area = r(document.querySelector('.problem-area')), stage = r(document.querySelector('.stage'));
  const line = document.querySelector('.block-line');
  const parts = [...line.children];
  for (const e of parts) {
    const b = r(e), what = e.className || e.tagName;
    if (!inside(b, area) || !inside(b, stage)) out.push(`${what} outside the stage (${Math.round(b.top)}..${Math.round(b.bottom)} in ${Math.round(area.top)}..${Math.round(area.bottom)}, x ${Math.round(b.left)}..${Math.round(b.right)})`);
    if (!inside(b, view)) out.push(`${what} off-screen`);
  }
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
    if (hit(r(parts[i]), r(parts[j]))) out.push(`${parts[i].className} overlaps ${parts[j].className}`);
  }
  for (const g of document.querySelectorAll('.block-group')) {
    const blocks = g.querySelector('.blocks');
    if (blocks && !inside(r(blocks), r(g))) out.push('blocks spill out of their group');
  }
  const sum = document.querySelector('.block-sum');
  if (sum && parseFloat(getComputedStyle(sum).fontSize) < 24) out.push(`the sum is ${getComputedStyle(sum).fontSize}`);
  if (sum && sum.scrollWidth > sum.clientWidth + 1) out.push('the sum is wider than its box');
  const pad = document.querySelector('.pad'), choicesEl = document.querySelector('[data-role="choices"]');
  let unit = null;
  if (isTap(form)) {
    if (pad.offsetParent !== null) out.push('the pad shows on a tap form');
    const choices = [...document.querySelectorAll('[data-role="choice"]')];
    if (choices.length !== 3) out.push(`${choices.length} choices`);
    const ctl = r(document.querySelector('.controls')), act = r(document.querySelector('.actions'));
    const rects = choices.map(r).sort((a, b) => a.left - b.left);
    if (rects.length && Math.max(...rects.map(b => b.top)) - Math.min(...rects.map(b => b.top)) > 1) out.push('the choices are not side by side (tops differ)');
    for (let i = 1; i < rects.length; i++) if (rects[i].left < rects[i - 1].right - 1) out.push(`choice ${i} overlaps choice ${i - 1}`);
    for (const [i, c] of choices.entries()) {
      const b = r(c);
      if (!inside(b, ctl)) out.push(`choice ${i} outside the controls`);
      if (!inside(b, view)) out.push(`choice ${i} off-screen`);
      if (b.top < act.bottom - 1 || hit(b, act)) out.push(`choice ${i} under the Hint/Pass row`);
      if (b.width < 64 || b.height < 64) out.push(`choice ${i} is ${Math.round(b.width)}x${Math.round(b.height)}`);
      const pic = c.querySelector('.blocks');
      const cs = getComputedStyle(c);
      const content = { left: b.left + parseFloat(cs.borderLeftWidth), right: b.right - parseFloat(cs.borderRightWidth),
        top: b.top + parseFloat(cs.borderTopWidth), bottom: b.bottom - parseFloat(cs.borderBottomWidth) };
      if (pic && !inside(r(pic), content)) out.push(`choice ${i}'s picture (${c.dataset.value}) spills out of its button ${Math.round(r(pic).width)}>${Math.round(content.right - content.left)}`);
      if (c.scrollWidth > c.clientWidth + 1 || c.scrollHeight > c.clientHeight + 1) out.push(`choice ${i} overflows ${c.scrollWidth}x${c.scrollHeight}>${c.clientWidth}x${c.clientHeight}`);
    }
    const sq = document.querySelector('.choices .block.square, .choices .block.rod');
    unit = sq ? r(sq).width : null;
  } else {
    if (choicesEl && choicesEl.offsetParent !== null) out.push('choices show on the typed form');
    const answer = document.querySelector('[data-role="answer"]');
    const cells = answer ? [...answer.querySelectorAll('.cell')].map(r) : [];
    if (!cells.length) out.push('no answer boxes');
    if (cells.some(c => c.height < 38 || c.width < 20)) out.push(`a box is ${Math.round(Math.min(...cells.map(c => c.width)))}x${Math.round(Math.min(...cells.map(c => c.height)))}`);
    if (cells.some(c => !inside(c, area) || !inside(c, view))) out.push('an answer box is clipped (outside the stage)');
    for (const g of document.querySelectorAll('[data-role="ghosts"] .cell')) if (!inside(r(g), area)) { out.push('a ghost digit is outside the stage'); break; }
  }
  const gsq = document.querySelector('.block-group .block.square, .block-group .block.rod');
  return { out, unit, groupUnit: gsq ? r(gsq).width : null };
};
// Hint dims one wrong picture, never the right one, and a dimmed picture looks faded (not red like a wrong tap).
const dimCheck = answer => {
  const out = [];
  const dim = [...document.querySelectorAll('.choice.dim')];
  if (dim.length !== 1) out.push(`${dim.length} dimmed choices after a hint`);
  if (dim.some(d => +d.dataset.value === answer)) out.push('the right picture is dimmed');
  const plain = document.querySelector('.choice:not(.dim):not(.wrong):not(.correct)');
  for (const d of dim) {
    const ds = getComputedStyle(d), ps = plain && getComputedStyle(plain);
    if (!(+ds.opacity < 1)) out.push('a dimmed picture is not faded');
    if (ps && ds.borderTopColor !== ps.borderTopColor) out.push(`a dimmed picture's border is ${ds.borderTopColor}, not ${ps.borderTopColor}`);
    if (ps && ds.backgroundColor !== ps.backgroundColor) out.push(`a dimmed picture's background is ${ds.backgroundColor}`);
  }
  return out;
};
const wrongCheck = value => {
  const out = [];
  const w = document.querySelector(`.choice[data-value="${value}"]`);
  const plain = document.querySelector('.choice:not(.dim):not(.wrong):not(.correct)');
  if (!w?.classList.contains('wrong')) return ['a wrong tap is not marked wrong'];
  if (!w.disabled) out.push('a wrong picture can be tapped again');
  if (plain && getComputedStyle(w).borderTopColor === getComputedStyle(plain).borderTopColor) out.push('a wrong picture looks like a plain one');
  if (document.querySelector('.choice.correct')) out.push('a wrong tap showed the right picture');
  return out;
};
const tapChoice = (page, v) => page.dispatchEvent(`[data-role="choice"][data-value="${v}"]`, 'pointerdown');

for (const op of WORLD_ONLY || SHAPES_ONLY || NUMBERS_ONLY || FRIENDS_ONLY || process.env.ROBO_ONLY || STRATEGY_ONLY ? [] : BLOCK_OPS) for (const [name, w, h] of views.filter(([n]) => WORLD_VIEWS.includes(n))) {
  const tag0 = op === '+' ? '' : 'sub-';
  const issues = new Set();
  const add = (tag, list) => list.forEach(i => issues.add(`${i} [${tag}]`));
  const units = [], groupUnits = [];
  for (const stage of [1, 2, 3]) {
    const done = Object.fromEntries(BLOCK_FORMS.map(f => [f, 0]));
    for (let seed = 1; BLOCK_FORMS.some(f => done[f] < BLOCK_SEEDS); seed++) {
      if (seed > BLOCK_SEEDS * 3 * 12) { add(`s${stage}`, [`only ${JSON.stringify(done)} problems per form after ${seed - 1} seeds`]); break; }
      const { ctx, page, errors } = await open(name, w, h, blockFixture(op, stage), BLOCK_QUERY, seed * 7919);
      const now = await blockNow(page);
      if (!now || now.op !== op || done[now.form] >= BLOCK_SEEDS) { await ctx.close(); continue; }
      const form = now.form, first = done[form] === 0, n = ++done[form];
      const tagOf = s => `s${stage} ${form} #${n} ${now.a}${op}${now.b} ${s}`;
      const shot = state => first ? page.screenshot({ path: `${OUT}/blocks-${tag0}${name}-s${stage}-${form}-${state.replace(/ /g, '-')}.png` }) : null;
      const snap = async (state, expect = expectFor(name)) => {
        add(tagOf(state), (await page.evaluate(measure, [undefined, expect])).issues);
        const res = await page.evaluate(blockCheck, [op, form]);
        add(tagOf(state), res.out);
        if (res.unit) units.push(res.unit);
        if (res.groupUnit) groupUnits.push(res.groupUnit);
        await shot(state);
      };
      await snap('fresh');
      if (await page.$eval('[data-action="hint"]', b => b.disabled)) add(tagOf('hint'), ['no hint available']);
      else {
        await page.dispatchEvent('[data-action="hint"]', 'pointerdown');
        await page.waitForTimeout(400);
        await snap('hint1');
        if (isTapForm(form)) add(tagOf('hint1'), await page.evaluate(dimCheck, now.answer));
      }
      if (first && isTapForm(form)) {
        // A rotation with the choices showing (and the hint up): still three across, inside the controls; then back.
        await page.setViewportSize({ width: h, height: w });
        await page.waitForTimeout(500);
        await snap('rotated', null);
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(500);
        await snap('rotated back');
        const wrong = await page.$$eval('[data-role="choice"]:not(:disabled)', (cs, a) => cs.map(c => +c.dataset.value).filter(v => v !== a), now.answer);
        if (!wrong.length) add(tagOf('wrong'), ['no wrong picture left to tap']);
        else {
          await tapChoice(page, wrong[0]);
          await page.waitForTimeout(450);
          await snap('wrong');
          add(tagOf('wrong'), await page.evaluate(wrongCheck, wrong[0]));
        }
        await tapChoice(page, now.answer);
        await page.waitForTimeout(600); // after its 0.5 s bounce, before the next problem (ADVANCE_MS 1 s)
        await snap('right');
        if (!(await page.$(`.choice.correct[data-value="${now.answer}"]`))) add(tagOf('right'), ['the right tap is not shown right']);
      } else if (first) {
        await page.dispatchEvent('[data-action="pass"]', 'pointerdown');
        await page.waitForTimeout(400);
        for (let i = 0; i < 12 && !(await page.$('[data-action="next"]')); i++) await page.dispatchEvent('[data-role="bubble"]', 'pointerdown');
        await page.waitForTimeout(300);
        await snap('passed');
      }
      add(tagOf('errors'), errors); await ctx.close();
    }
  }
  // A right answer, then a next problem on the other side (pad <-> choices): the celebration keeps playing, as for any next problem.
  if (op === '+') for (const [from, to] of [['typed', 'tap'], ['tap', 'typed']]) {
    let checked = false;
    for (let seed = 1; seed <= 80 && !checked; seed++) {
      const { ctx, page, errors } = await open(name, w, h, blockFixture(op, 2, { total: 39 }), BLOCK_QUERY, seed * 7919);
      const a = await blockNow(page);
      if (!a || (isTapForm(a.form) ? 'tap' : 'typed') !== from) { await ctx.close(); continue; }
      if (isTapForm(a.form)) await tapChoice(page, a.answer);
      else await page.evaluate(n => {
        const tap = s => document.querySelector(s).dispatchEvent(new Event('pointerdown', { bubbles: true }));
        for (const d of String(n)) tap(`[data-key="${d}"]`);
        tap('[data-key="submit"]');
      }, a.answer);
      // Poll until the next problem shows; the moment must have been playing just before and still be playing just after.
      let before = false, next = null;
      for (let i = 0; i < 40; i++) {
        const st = await page.evaluate(() => ({ m: !!document.querySelector('[data-moment]') }));
        const b = await blockNow(page);
        if (b && (b.a !== a.a || b.b !== a.b || b.form !== a.form)) { next = { ...b, m: st.m }; break; }
        before = st.m;
        await page.waitForTimeout(60);
      }
      if (!next || (isTapForm(next.form) ? 'tap' : 'typed') !== to || !before) { await ctx.close(); continue; }
      checked = true;
      const tag = `cel ${from}->${to} seed ${seed}`;
      if (!next.m) add(tag, ['the celebration ended when the next problem went between the pad and the choices']);
      await page.waitForTimeout(400);
      if (!(await page.$('[data-moment]'))) add(tag, ['the celebration ended within 0.4 s of the next problem']);
      else {
        add(tag, await page.evaluate(() => {
          const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
          const parts = [...document.querySelectorAll('[data-role="robo-moment"] :is(.robo-slot, .robo-words, .robo-fireworks, .robo-ball, .robo-goal)')]
            .map(e => e.getBoundingClientRect()).filter(b => b.width > 0);
          const out = [];
          for (const [n, s] of [['problem', '.problem'], ['controls', '.controls'], ['answer', '[data-role="answer"]']]) {
            const e = document.querySelector(s);
            if (e && parts.some(p => hit(p, e.getBoundingClientRect()))) out.push(`moment over ${n}`);
          }
          return out;
        }));
        await page.screenshot({ path: `${OUT}/blocks-${name}-cel-${from}-${to}.png` });
      }
      add(tag, errors); await ctx.close();
    }
    if (!checked) add(`cel ${from}->${to}`, ['no seed went that way with a celebration; widen the search']);
  }
  const ok = issues.size === 0;
  if (!ok) failures++;
  const list = [...issues];
  const stat = xs => xs.length ? `${Math.min(...xs).toFixed(1)}..${Math.max(...xs).toFixed(1)}px` : '-';
  console.log(`blocks-${tag0}${name}`.padEnd(24), ok ? 'ok' : 'FAIL', `choice unit ${stat(units)}, group unit ${stat(groupUnits)}`,
    ok ? '' : '\n    ' + list.slice(0, 16).join('\n    ') + (list.length > 16 ? `\n    …+${list.length - 16}` : ''));
}

// ---- Number sense (2026-12-13): skip-counting rows (A `next`, B `gap`, typed) and place value (E `blocks` typed, D `worth`
// tapped), per view in WORLD_VIEWS. Fixture: progress v12 (its own key), no welcome, numbers.skip and numbers.place both at
// stage 1, 2, 3 in turn (calibrating, so every problem is exactly that stage), ?numberShare=1&shapeShare=0&blockShare=0 (every
// problem is number sense, half each kind). Seeds are opened until each style of the stage has NUMBER_SEEDS problems (default 6).
// Per problem: fresh, hint 1, rotated and back (D: with its choices showing), hint 2, Pass; each state runs measure() plus
// senseCheck (skip: five slots inside .problem-area on one line, contents inside their slots and not overlapping, digits >= 20px,
// boxes >= 38px and inside the row; E: picture and boxes inside the stage; D: the number inside the stage with one .mark, three
// buttons with equal tops side by side inside the controls, below Hint/Pass, >= 64px tall, pad hidden). Hints stop short (no
// "The answer is", empty boxes, no ghosts, no green choice); D's hint 1 dims nothing and hint 2 dims exactly one wrong button.
// The first D problem per stage is reopened (same seed, same problem) for a wrong tap (red, disabled) and the right tap (green).
// Random rows almost never hold a four-digit number (only 1000 itself), so each view also renders the widest stage-3 rows
// through the dev server's own senseProblemView (portrait and landscape) and checks them the same way.
// Screenshots: OUT/numbers-<view>-s<stage>-<style>-<state>.png (first problem of each stage x style), numbers-<view>-wide-<i>[-rot].png.
const NUMBER_SEEDS = +(process.env.NUMBER_SEEDS ?? 6);
const SHOW = process.env.ALL ? Infinity : 20; // ALL=1 lists every issue
const NUMBER_KEY = SAVE_KEY;
const NUMBER_QUERY = '?numberShare=1&shapeShare=0&blockShare=0';
const NUMBER_STYLES = { 1: ['next', 'blocks'], 2: ['next', 'gap', 'worth'], 3: ['next', 'gap', 'worth'] };
const numberFixture = stage => {
  const { version, ...rest } = progressFor(1);
  const ladder = { level: stage, window: [], calibrationLeft: 10 };
  return { ...rest, version: 12, unlocked: ['addition'], welcome: null, total: 41,
    addition: { level: 4, window: [], calibrationLeft: 0 }, numbers: { skip: ladder, place: { ...ladder } } };
};
// The problem as the DOM shows it, and its answer (skip: from the step between two shown numbers; E: the group's n; D: the
// marked digit times its place).
const senseNow = page => page.evaluate(() => {
  const p = document.querySelector('.sense-problem');
  if (!p) return null;
  const style = p.dataset.style;
  if (p.dataset.kind === 'skip') {
    const slots = [...p.querySelectorAll('.sense-slot')];
    const vals = slots.map(s => s.querySelector('.sense-num') ? +s.textContent : null);
    const blank = vals.indexOf(null);
    const known = vals.map((v, i) => [i, v]).filter(([, v]) => v !== null);
    const [[i0, v0], [i1, v1]] = known;
    const step = (v1 - v0) / (i1 - i0);
    return { style, kind: 'skip', key: vals.join(','), answer: v0 + step * (blank - i0), digits: Math.max(...vals.filter(v => v !== null).map(v => String(v).length), String(v0 + step * (blank - i0)).length) };
  }
  if (style === 'blocks') { const n = +p.querySelector('.block-group').dataset.n; return { style, kind: 'place', key: `b${n}`, answer: n, digits: 2 }; }
  const VALUE = { hundreds: 100, tens: 10, ones: 1 };
  const mark = p.querySelector('.digit.mark');
  const n = p.querySelector('.sense-number').textContent;
  return { style, kind: 'place', key: `w${n}${mark.dataset.place}`, answer: +mark.textContent * VALUE[mark.dataset.place], digits: n.length };
});
const senseCheck = ([style]) => {
  const out = [];
  const r = e => e.getBoundingClientRect();
  const inside = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
  const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const view = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  const px = n => Math.round(n);
  const prob = document.querySelector('.sense-problem');
  if (!prob) return { out: ['not a sense problem'] };
  if (prob.dataset.style !== style) out.push(`style ${prob.dataset.style} is not ${style}`);
  const area = r(document.querySelector('.problem-area')), stage = r(document.querySelector('.stage'));
  const held = (what, b) => {
    if (!inside(b, area) || !inside(b, stage)) out.push(`${what} outside the stage (y ${px(b.top)}..${px(b.bottom)} in ${px(area.top)}..${px(area.bottom)}, x ${px(b.left)}..${px(b.right)} in ${px(area.left)}..${px(area.right)})`);
    if (!inside(b, view)) out.push(`${what} off-screen`);
  };
  const boxes = (within, what) => {
    const cells = [...document.querySelectorAll('[data-role="answer"] .cell')].map(r);
    if (!cells.length) { out.push('no answer boxes'); return; }
    if (cells.some(c => c.height < 38 || c.width < 20)) out.push(`a box is ${px(Math.min(...cells.map(c => c.width)))}x${px(Math.min(...cells.map(c => c.height)))}`);
    if (cells.some(c => !inside(c, within))) out.push(`an answer box is outside the ${what}`);
    for (const g of document.querySelectorAll('[data-role="ghosts"] .cell')) if (!inside(r(g), area)) { out.push('a ghost digit is outside the stage'); break; }
  };
  const pad = document.querySelector('.pad'), choicesEl = document.querySelector('[data-role="choices"]');
  let font = null;
  if (style === 'next' || style === 'gap') {
    const row = prob.querySelector('.sense-row');
    const rr = r(row);
    held('the row', rr);
    if (row.scrollWidth > row.clientWidth + 1) out.push(`the row is wider than its box ${row.scrollWidth}>${row.clientWidth}`);
    const slots = [...row.children];
    if (slots.length !== 5) out.push(`${slots.length} slots`);
    const blanks = slots.map((s, i) => s.querySelector('[data-role="answer"]') ? i : -1).filter(i => i >= 0);
    if (blanks.length !== 1) out.push(`${blanks.length} blanks`);
    else if (style === 'next' ? blanks[0] !== 4 : !(blanks[0] >= 1 && blanks[0] <= 3)) out.push(`blank in slot ${blanks[0] + 1}`);
    const contents = slots.map(s => s.firstElementChild).filter(Boolean);
    const rects = contents.map(r);
    for (const [i, s] of slots.entries()) {
      if (s.scrollWidth > s.clientWidth + 1) out.push(`slot ${i + 1} overflows ${s.scrollWidth}>${s.clientWidth}`);
      if (contents[i] && !inside(rects[i], r(s))) out.push(`slot ${i + 1}'s ${contents[i].className} spills out of it`);
      held(`slot ${i + 1}`, rects[i]);
    }
    for (let i = 1; i < rects.length; i++) if (rects[i].left < rects[i - 1].right - 1) out.push(`slot ${i + 1} overlaps slot ${i}`);
    const mids = rects.map(b => (b.top + b.bottom) / 2);
    if (Math.max(...mids) - Math.min(...mids) > Math.min(...rects.map(b => b.height)) / 2) out.push('the row is not on one line');
    const num = row.querySelector('.sense-num');
    font = num ? parseFloat(getComputedStyle(num).fontSize) : null;
    if (font !== null && font < 20) out.push(`digits are ${font.toFixed(1)}px`);
    boxes(rr, 'row');
  } else if (style === 'blocks') {
    const line = prob.querySelector('.sense-line');
    const parts = [...line.children];
    for (const e of parts) held(e.className, r(e));
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) if (hit(r(parts[i]), r(parts[j]))) out.push(`${parts[i].className} overlaps ${parts[j].className}`);
    const g = prob.querySelector('.block-group'), b = g?.querySelector('.blocks');
    if (!b) out.push('no block picture');
    else {
      if (!inside(r(b), r(g))) out.push('blocks spill out of their group');
      const sq = b.querySelector('.block');
      if (!sq || r(sq).width < 4) out.push(`a block is ${sq ? r(sq).width.toFixed(1) : 0}px wide`);
      font = sq ? r(sq).width : null;
    }
    boxes(area, 'stage');
  } else {
    const number = prob.querySelector('.sense-number');
    held('the number', r(number));
    for (const e of prob.querySelector('.sense-line').children) held(e.className || 'text', r(e));
    const marks = number.querySelectorAll('.mark').length;
    if (marks !== 1) out.push(`${marks} marked digits`);
    font = parseFloat(getComputedStyle(number).fontSize);
    if (font < 24) out.push(`the number is ${font}px`);
    if (pad.offsetParent !== null) out.push('the pad shows on a tap problem');
    if (!choicesEl || choicesEl.offsetParent === null) out.push('no choices row');
    const choices = [...document.querySelectorAll('[data-role="choice"]')];
    if (choices.length !== 3) out.push(`${choices.length} choices`);
    const ctl = r(document.querySelector('.controls')), act = r(document.querySelector('.actions'));
    const rects = choices.map(r).sort((a, b) => a.left - b.left);
    if (rects.length && Math.max(...rects.map(b => b.top)) - Math.min(...rects.map(b => b.top)) > 1) out.push('the choices are not side by side (tops differ)');
    for (let i = 1; i < rects.length; i++) if (rects[i].left < rects[i - 1].right - 1) out.push(`choice ${i} overlaps choice ${i - 1}`);
    for (const [i, c] of choices.entries()) {
      const b = r(c);
      if (!inside(b, ctl)) out.push(`choice ${i} outside the controls`);
      if (!inside(b, view)) out.push(`choice ${i} off-screen`);
      if (b.top < act.bottom - 1 || hit(b, act)) out.push(`choice ${i} under the Hint/Pass row`);
      if (b.width < 64 || b.height < 64) out.push(`choice ${i} is ${px(b.width)}x${px(b.height)}`);
      if (c.scrollWidth > c.clientWidth + 1 || c.scrollHeight > c.clientHeight + 1) out.push(`choice ${i} (${c.dataset.value}) overflows ${c.scrollWidth}x${c.scrollHeight}>${c.clientWidth}x${c.clientHeight}`);
    }
  }
  if (style !== 'worth' && choicesEl && choicesEl.offsetParent !== null) out.push('choices show on a typed problem');
  return { out, font };
};
// Hints stop short: nothing gives the answer away before Pass.
const shortCheck = () => {
  const out = [];
  const bubble = document.querySelector('[data-role="bubble"]').textContent;
  if (/answer is/i.test(bubble)) out.push(`a hint says "${bubble}"`);
  const typed = document.querySelector('[data-role="answer"]')?.textContent.replace(/\s/g, '');
  if (typed) out.push(`a hint filled the boxes with "${typed}"`);
  if (document.querySelector('[data-role="ghosts"] .ghost')) out.push('a hint showed ghost digits');
  if (document.querySelector('.choice.correct')) out.push('a hint showed the right button');
  return out;
};
// The widest stage-3 rows (four digits; four answer boxes), drawn by the dev server's own view in the live layout.
const WIDE_ROWS = [
  [[960, 970, 980, 990, null], 1000, 'next'], [[600, 700, 800, 900, null], 1000, 'next'], [[1000, 900, 800, 700, null], 600, 'next'],
  [[1000, null, 980, 970, 960], 990, 'gap'], [[960, 970, 980, null, 1000], 990, 'gap'], [[600, 700, 800, null, 1000], 900, 'gap'],
];
const renderWide = (page, [row, answer, style]) => page.evaluate(async ([row, answer, style]) => {
  const { renderSenseProblem } = await import('/src/ui/senseProblemView.ts');
  const { initialEntry } = await import('/src/core/entry.ts');
  const problem = { op: '+', a: 0, b: 0, level: 0, sense: { kind: 'skip', style, stage: 3, answer, row, step: 10, dir: 1 } };
  // A typed row: the pad shows and the choices row is empty and hidden, as the app does for one.
  const choices = document.querySelector('[data-role="choices"]');
  choices.replaceChildren(); choices.hidden = true; document.querySelector('.pad').hidden = false;
  renderSenseProblem(document.querySelector('.sense-problem').parentElement, { problem, entry: initialEntry(), ghosts: {}, highlight: null, phase: 'answering' });
  await new Promise(res => requestAnimationFrame(() => requestAnimationFrame(res)));
}, [row, answer, style]);

for (const [name, w, h] of WORLD_ONLY || SHAPES_ONLY || BLOCKS_ONLY || FRIENDS_ONLY || process.env.ROBO_ONLY || STRATEGY_ONLY ? [] : views.filter(([n]) => WORLD_VIEWS.includes(n))) {
  const issues = new Set();
  const add = (tag, list) => list.forEach(i => issues.add(`${i} [${tag}]`));
  const seen = {}, fonts = {};
  let maxDigits = 0;
  for (const stage of [1, 2, 3]) {
    const styles = NUMBER_STYLES[stage];
    const done = Object.fromEntries(styles.map(s => [s, 0]));
    const keys = new Set();
    seen[stage] = new Set();
    for (let seed = 1; styles.some(s => done[s] < NUMBER_SEEDS); seed++) {
      if (seed > NUMBER_SEEDS * styles.length * 8) { add(`s${stage}`, [`only ${JSON.stringify(done)} problems per style after ${seed - 1} seeds`]); break; }
      const opened = () => open(name, w, h, numberFixture(stage), NUMBER_QUERY, seed * 7919, NUMBER_KEY);
      let { ctx, page, errors } = await opened();
      const now = await senseNow(page);
      if (now) seen[stage].add(now.style);
      if (!now || !styles.includes(now.style) || done[now.style] >= NUMBER_SEEDS || keys.has(now.key)) {
        if (now && !styles.includes(now.style)) add(`s${stage}`, [`style ${now.style} drawn at stage ${stage}`]);
        await ctx.close(); continue;
      }
      keys.add(now.key);
      const style = now.style, first = done[style] === 0, n = ++done[style];
      maxDigits = Math.max(maxDigits, now.digits);
      const tagOf = s => `s${stage} ${style} #${n} ${now.key} ${s}`;
      const shot = state => first ? page.screenshot({ path: `${OUT}/numbers-${name}-s${stage}-${style}-${state.replace(/ /g, '-')}.png` }) : null;
      const snap = async (state, expect = expectFor(name)) => {
        add(tagOf(state), (await page.evaluate(measure, [undefined, expect])).issues);
        const res = await page.evaluate(senseCheck, [style]);
        add(tagOf(state), res.out);
        if (res.font) (fonts[style] ??= []).push(res.font);
        await shot(state);
      };
      const dims = () => page.$$eval('.choice.dim', ds => ds.map(d => +d.dataset.value));
      await snap('fresh');
      for (let k = 1; k <= 2; k++) {
        if (await page.$eval('[data-action="hint"]', b => b.disabled)) { add(tagOf(`hint${k}`), ['no hint available']); break; }
        await page.dispatchEvent('[data-action="hint"]', 'pointerdown');
        await page.waitForTimeout(400);
        await snap(`hint${k}`);
        add(tagOf(`hint${k}`), await page.evaluate(shortCheck));
        if (style === 'worth') {
          const d = await dims();
          if (k === 1 && d.length) add(tagOf('hint1'), [`hint 1 dimmed ${d.join(',')}`]);
          if (k === 2 && (d.length !== 1 || d[0] === now.answer)) add(tagOf('hint2'), [`hint 2 dimmed [${d.join(',')}] (answer ${now.answer})`]);
        }
        if (k === 1) {
          await page.setViewportSize({ width: h, height: w });
          await page.waitForTimeout(500);
          await snap('rotated', null);
          await page.setViewportSize({ width: w, height: h });
          await page.waitForTimeout(500);
          await snap('rotated back');
        }
      }
      if (!(await page.$eval('[data-action="hint"]', b => b.disabled))) add(tagOf('hints'), ['a third hint is offered']);
      await page.dispatchEvent('[data-action="pass"]', 'pointerdown');
      await page.waitForTimeout(400);
      for (let i = 0; i < 12 && !(await page.$('[data-action="next"]')); i++) await page.dispatchEvent('[data-role="bubble"]', 'pointerdown');
      await page.waitForTimeout(300);
      await snap('passed');
      if (style !== 'worth') {
        const ghosts = await page.$$eval('[data-role="ghosts"] .ghost', gs => gs.map(g => g.textContent).join(''));
        if (ghosts !== String(now.answer)) add(tagOf('passed'), [`Pass showed "${ghosts}", not ${now.answer}`]);
      }
      add(tagOf('errors'), errors); await ctx.close();
      if (first && style === 'worth') {
        // The same seed again (same problem): a wrong tap is red and disabled, the right tap is green.
        ({ ctx, page, errors } = await opened());
        const again = await senseNow(page);
        if (again?.key !== now.key) add(tagOf('taps'), [`reopened as ${again?.key}`]);
        else {
          const wrong = await page.$$eval('[data-role="choice"]', (cs, a) => cs.map(c => +c.dataset.value).filter(v => v !== a), now.answer);
          await tapChoice(page, wrong[0]);
          await page.waitForTimeout(450);
          await snap('wrong');
          add(tagOf('wrong'), await page.evaluate(wrongCheck, wrong[0]));
          await tapChoice(page, now.answer);
          await page.waitForTimeout(600); // after its 0.5 s bounce, before the next problem
          await snap('right');
          const right = await page.evaluate(a => {
            const c = document.querySelector(`.choice[data-value="${a}"]`);
            return c?.classList.contains('correct') ? getComputedStyle(c).borderTopColor : null;
          }, now.answer);
          if (right !== 'rgb(43, 182, 115)') add(tagOf('right'), [`the right tap is ${right ?? 'not marked'}, not green`]);
        }
        add(tagOf('errors'), errors); await ctx.close();
      }
    }
  }
  // The widest rows, both ways up.
  {
    const { ctx, page, errors } = await open(name, w, h, numberFixture(3), NUMBER_QUERY, 7919, NUMBER_KEY);
    if (!(await page.$('.sense-problem'))) add('wide', ['no sense problem to draw over']);
    else for (const [vw, vh, rot] of [[w, h, ''], [h, w, '-rot']]) {
      if (rot) { await page.setViewportSize({ width: vw, height: vh }); await page.waitForTimeout(500); }
      for (const [i, row] of WIDE_ROWS.entries()) {
        await renderWide(page, row);
        const tag = `wide ${row[0].map(v => v ?? '_').join(',')}${rot}`;
        add(tag, (await page.evaluate(measure, [undefined, rot ? null : expectFor(name)])).issues);
        const res = await page.evaluate(senseCheck, [row[2]]);
        add(tag, res.out);
        if (res.font) (fonts.wide ??= []).push(res.font);
        await page.screenshot({ path: `${OUT}/numbers-${name}-wide-${i}${rot}.png` });
      }
    }
    add('wide errors', errors); await ctx.close();
  }
  for (const st of [1, 2, 3]) for (const s of NUMBER_STYLES[st]) if (!seen[st].has(s)) issues.add(`style ${s} never drawn at stage ${st}; raise NUMBER_SEEDS [coverage]`);
  const ok = issues.size === 0;
  if (!ok) failures++;
  const list = [...issues];
  const stat = xs => xs?.length ? `${Math.min(...xs).toFixed(0)}..${Math.max(...xs).toFixed(0)}` : '-';
  console.log(`numbers-${name}`.padEnd(24), ok ? 'ok' : 'FAIL', [1, 2, 3].map(s => `s${s}:${[...seen[s]].join('/')}`).join(' '),
    `| max digits ${maxDigits} | px next ${stat(fonts.next)} gap ${stat(fonts.gap)} wide ${stat(fonts.wide)} worth ${stat(fonts.worth)} unit ${stat(fonts.blocks)}`,
    ok ? '' : '\n    ' + list.slice(0, SHOW).join('\n    ') + (list.length > SHOW ? `\n    …+${list.length - SHOW}` : ''));
}

// ---- Friends move in (2026-12-14), per view in WORLD_VIEWS. Fixtures are progress v12 (SAVE_KEY), day 3 practised with its
// pick spent (picksUsed 1), so the only thing owed is a move-in.
// 1. Move-in: two houses, nobody in them. The first right answer opens the prompt (data-role="movein"): three friend buttons
//    >= 44px inside the viewport and taking their own tap, OK disabled, no pick-dim over the first house (the pick-zone holds
//    it); a friend, rotate and back (still fits, choice kept), OK -> that friend saved on the first house; after the cheer the
//    prompt comes back for the second house with the two left. Screenshots out/friends-<view>-movein[-chosen|-rotated|-cheer|-2].png.
// 2. Waving: three housed friends (houses at the far left and far right of the area too) in a 20-star walk, a conga (total 99)
//    and a day celebration. The friends are drawn inside the scene picture (an <img> of an SVG), so their boxes are read off the
//    picture's own SVG (decoded from its src) and mapped through its viewBox: each inside the viewport, shorter than a door at
//    its depth, Robo's slots overlapping none (at ~40% and ~70% of the scene, and every ~250 ms in between and after), the sharp
//    picture waves (keyframes) unless RM=1 (then still), the blurred picture has no data-friend; the whole thing (answer to the
//    math back) under 8 s, the conga scene under 6.4 s. Screenshots out/friends-<view>-cel-<stars|conga|day>[-rm].png.
const FRIENDS_V12 = { ...progressFor(1), version: 12,
  numbers: { skip: { level: 1, window: [], calibrationLeft: 10 }, place: { level: 1, window: [], calibrationLeft: 10 } } };
const friendsFixture = (items, day = { right: 0, days: 3, practised: 3 }, total = 41) => ({ ...FRIENDS_V12, total,
  day: { date: TODAY, lastDone: YESTERDAY, ...day }, world: { items, picksUsed: 1, offer: null } });
const MOVEIN_ITEMS = [
  { kind: 'house', area: 0, x: 90, y: 230 }, { kind: 'tree', area: 0, x: 200, y: 180 }, { kind: 'house', area: 0, x: 190, y: 300 },
];
const FRIEND_ITEMS = [
  { kind: 'mountain', area: 0, x: 190, y: 90 }, { kind: 'house', area: 0, x: 14, y: 220, friend: 'beep' },
  { kind: 'house', area: 0, x: 258, y: 250, friend: 'boom' }, { kind: 'house', area: 0, x: 140, y: 320, friend: 'room' },
  { kind: 'tree', area: 0, x: 90, y: 170 },
];
// In the page: the prompt fits, its buttons are finger-sized and take their own tap, the house is bright.
const moveInCheck = ([n, item]) => {
  const out = [];
  const root = document.querySelector('[data-role="movein"]');
  if (!root) return ['no move-in prompt'];
  const inside = (t, b) => { if (b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1) out.push(`${t} off-screen`); };
  const frame = document.querySelector('[data-role="movein"] [data-role="pick-frame"]').getBoundingClientRect();
  inside('frame', frame);
  const btns = [...root.querySelectorAll('[data-role="movein-friend"]')];
  if (btns.length !== n) out.push(`${btns.length} friend buttons, not ${n}`);
  for (const b of [...btns, root.querySelector('[data-role="movein-ok"]')]) {
    const t = b.dataset.friend ?? 'OK', r = b.getBoundingClientRect();
    inside(t, r);
    if (r.width < 44 || r.height < 44) out.push(`${t} ${Math.round(r.width)}x${Math.round(r.height)} < 44`);
    if (r.top < frame.bottom - 1) out.push(`${t} over the frame`);
    if (!b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2))) out.push(`a tap on ${t} does not reach it`);
  }
  const de = document.documentElement;
  if (de.scrollHeight > innerHeight + 1 || de.scrollWidth > innerWidth + 1) out.push('page scrolls');
  const robo = document.querySelector('[data-role="robo"]');
  if (robo && !robo.hidden && getComputedStyle(robo).visibility !== 'hidden') out.push('the real Robo shows under the prompt');
  const words = root.querySelector('[data-role="movein-words"]')?.textContent;
  if (words !== 'Who should move in?') out.push(`Robo says "${words}"`);
  // The house (drawn x -30..30, y -64..0 at its depth scale) is not under any dim, and the bright zone holds it.
  const k = frame.width / 270, s = 0.4 + 0.75 * (item.y - 90) / 270;
  const house = { left: frame.left + (item.x - 30 * s) * k, right: frame.left + (item.x + 30 * s) * k,
    top: frame.top + (item.y - 64 * s) * k, bottom: frame.top + item.y * k };
  const hit = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const dims = [...root.querySelectorAll('[data-role="pick-dim"]')].map(d => d.getBoundingClientRect());
  if (dims.length !== 4) out.push(`${dims.length} dims, not 4`);
  if (dims.some(d => d.width > 0 && d.height > 0 && hit(d, house))) out.push('a dim covers the house');
  const zone = root.querySelector('[data-role="pick-zone"]')?.getBoundingClientRect();
  if (!zone) out.push('no pick-zone');
  else if (zone.left > house.left + 1 || zone.right < house.right - 1 || zone.top > house.top + 1 || zone.bottom < house.bottom - 1) out.push('the zone does not hold the house');
  return out;
};
// In the page: every friend in the sharp picture, its box on screen; Robo's slots; the blurred picture's friends.
const friendBoxes = () => {
  const svgOf = img => new DOMParser().parseFromString(decodeURIComponent(img.getAttribute('src').replace(/^data:image\/svg\+xml;charset=utf-8,/, '')), 'image/svg+xml');
  const sharp = document.querySelector('[data-role="world-sharp"]');
  const blurred = document.querySelector('[data-role="world-bg"] .world-blurred');
  const doc = sharp?.getAttribute('src') ? svgOf(sharp) : null;
  const ir = sharp.getBoundingClientRect();
  const [vx, , vw, vh] = (doc?.documentElement.getAttribute('viewBox') ?? '0 0 1 1').split(' ').map(Number);
  const k = ir.width / vw; // slice with matching aspect: one scale both ways
  const friends = doc ? [...doc.querySelectorAll('[data-friend]')].map(g => {
    const s = g.querySelector('svg'), a = n => +s.getAttribute(n);
    const x = a('x'), y = a('y'), w = a('width'), h = a('height');
    return { name: g.dataset.friend, feetY: y + h, left: ir.left + (x - vx) * k, right: ir.left + (x + w - vx) * k,
      top: ir.top + y * k, bottom: ir.top + (y + h) * k, door: 28 * (0.4 + 0.75 * (y + h - 90) / 270) * k };
  }) : [];
  const waves = doc ? doc.documentElement.outerHTML.includes('@keyframes') : false;
  const blurFriends = blurred?.getAttribute('src') ? (svgOf(blurred).querySelectorAll('[data-friend]').length) : 0;
  const robo = [...document.querySelectorAll('[data-role="robo-moment"] .robo-slot')].map(e => e.getBoundingClientRect())
    .filter(b => b.width > 0).map(b => ({ left: b.left, right: b.right, top: b.top, bottom: b.bottom }));
  return { friends, waves, blurFriends, robo, vh, ih: ir.height, k };
};
// Each friend Robo's slots overlap, with the overlap in px (w x h) and Robo's feet vs the friend's (px; + = Robo nearer).
const overlapNames = ({ friends, robo }) => friends.flatMap(f => robo.flatMap(r => {
  const ow = Math.min(r.right, f.right) - Math.max(r.left, f.left), oh = Math.min(r.bottom, f.bottom) - Math.max(r.top, f.top);
  return ow > 1 && oh > 1 ? [`${f.name} ${Math.round(ow)}x${Math.round(oh)} feet${r.bottom >= f.bottom ? '+' : ''}${Math.round(r.bottom - f.bottom)}`] : [];
}));
for (const [name, w, h] of process.env.ROBO_ONLY || WORLD_ONLY || SHAPES_ONLY || BLOCKS_ONLY || NUMBERS_ONLY || STRATEGY_ONLY ? [] : views.filter(([n]) => WORLD_VIEWS.includes(n))) {
  const issues = new Set();
  const notes = [];
  const add = (tag, list) => list.forEach(i => issues.add(`${i} [${tag}]`));
  const shot = (page, state) => page.screenshot({ path: `${OUT}/friends-${name}-${state}${RM ? '-rm' : ''}.png` });
  const saved = page => page.evaluate(key => JSON.parse(localStorage.getItem(key)).world, SAVED_KEY);

  // 1. Move-in.
  let { ctx, page, errors } = await open(name, w, h, friendsFixture(MOVEIN_ITEMS), '', 7919, SAVE_KEY);
  await answerNow(page);
  try { await page.waitForSelector('[data-role="movein"]', { timeout: 8000 }); } catch { add('movein', ['the prompt did not open']); }
  if (await page.$('[data-role="movein"]')) {
    await page.waitForTimeout(500);
    add('movein open', await page.evaluate(moveInCheck, [3, MOVEIN_ITEMS[0]]));
    if (!(await page.$eval('[data-role="movein-ok"]', b => b.disabled))) add('movein open', ['OK enabled before a friend']);
    if (RM) add('movein open', await page.evaluate(() => document.getAnimations().map(a => a.animationName ?? 'transition').map(n => `moves under Reduce Motion: ${n}`)));
    await shot(page, 'movein');
    const before = await answerText(page);
    const k5 = await page.evaluate(() => { const b = document.querySelector('[data-key="5"]').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await page.touchscreen.tap(...k5);
    await page.keyboard.press('3');
    if ((await answerText(page)) !== before) add('movein', ['the answer changed under the prompt']);
    const offered = await page.$$eval('[data-role="movein-friend"]', bs => bs.map(b => b.dataset.friend));
    if (offered.join() !== 'beep,boom,room') add('movein', [`offered ${offered.join()}`]);
    const pickFriend = offered[1] ?? 'boom';
    await tapEl(page, `[data-role="movein-friend"][data-friend="${pickFriend}"]`);
    await page.waitForTimeout(300);
    const selected = () => page.$$eval('[data-role="movein-friend"][data-selected]', bs => bs.map(b => b.dataset.friend).join());
    if ((await selected()) !== pickFriend) add('movein chosen', [`selected ${await selected()}, not ${pickFriend}`]);
    if (await page.$eval('[data-role="movein-ok"]', b => b.disabled)) add('movein chosen', ['OK still disabled']);
    add('movein chosen', await page.evaluate(moveInCheck, [3, MOVEIN_ITEMS[0]]));
    await shot(page, 'movein-chosen');
    await page.setViewportSize({ width: h, height: w });
    await page.waitForTimeout(500);
    add('movein rotated', await page.evaluate(moveInCheck, [3, MOVEIN_ITEMS[0]]));
    if ((await selected()) !== pickFriend) add('movein rotated', ['choice lost']);
    await shot(page, 'movein-rotated');
    await page.setViewportSize({ width: w, height: h });
    await page.waitForTimeout(500);
    add('movein rotated back', await page.evaluate(moveInCheck, [3, MOVEIN_ITEMS[0]]));
    if ((await selected()) !== pickFriend) add('movein rotated back', ['choice lost']);
    await tapEl(page, '[data-role="movein-ok"]');
    await page.waitForTimeout(400);
    const cheer = await page.evaluate(() => [document.querySelector('[data-role="movein-words"]')?.textContent,
      document.querySelectorAll('[data-role="movein"] [data-role="pick-dim"]').length]);
    const nameOf = f => f[0].toUpperCase() + f.slice(1);
    if (cheer[0] !== `Welcome home, ${nameOf(pickFriend)}!`) add('movein ok', [`cheer "${cheer[0]}"`]);
    if (cheer[1]) add('movein ok', ['dims still showing']);
    await shot(page, 'movein-cheer');
    const w1 = await saved(page);
    const housed = w1.items.map(i => i.friend ?? null);
    if (housed.join() !== [pickFriend, null, null].join()) add('movein ok', [`saved friends ${JSON.stringify(housed)}`]);
    // A second OK tap after the first does nothing (locked).
    await tapEl(page, '[data-role="movein-ok"]').catch(() => {});
    if ((await saved(page)).items.filter(i => i.friend).length !== 1) add('movein ok', ['a second OK changed the save']);
    // The second house: the prompt comes back after the cheer with the two friends left.
    try {
      await page.waitForFunction(n => document.querySelectorAll('[data-role="movein-friend"]').length === n
        && !document.querySelector('[data-role="movein"][data-locked]'), 2, { timeout: 5000 });
      await page.waitForTimeout(500);
      add('movein 2', await page.evaluate(moveInCheck, [2, MOVEIN_ITEMS[2]]));
      const left = await page.$$eval('[data-role="movein-friend"]', bs => bs.map(b => b.dataset.friend));
      if (left.includes(pickFriend)) add('movein 2', [`${pickFriend} offered again`]);
      await shot(page, 'movein-2');
      await tapEl(page, `[data-role="movein-friend"][data-friend="${left[0]}"]`);
      await page.waitForTimeout(200);
      await tapEl(page, '[data-role="movein-ok"]');
      await page.waitForTimeout(400);
      const w2 = await saved(page);
      if (w2.items.map(i => i.friend ?? null).join() !== [pickFriend, null, left[0]].join()) add('movein 2', [`saved ${JSON.stringify(w2.items)}`]);
      try { await page.waitForSelector('[data-role="movein"]', { state: 'detached', timeout: 5000 }); } catch { add('movein 2', ['the prompt did not close']); }
      await page.waitForTimeout(400);
      add('movein done', (await page.evaluate(measure, [undefined, expectFor(name)])).issues);
      const now = await answerText(page);
      await page.dispatchEvent('[data-key="2"]', 'pointerdown');
      if ((await answerText(page)) === now) add('movein done', ['the pad does nothing after the prompt']);
      // The blurred world behind the math never has a friend.
      const bf = await page.evaluate(friendBoxes);
      if (bf.blurFriends) add('movein done', [`${bf.blurFriends} friends in the blurred world`]);
    } catch { add('movein 2', ['no second prompt with two friends']); }
  }
  add('movein errors', errors); await ctx.close();

  // 2. Waving.
  const celebrations = [
    ['stars', friendsFixture(FRIEND_ITEMS, undefined, 19), '?roboRng=0', 'walk'],
    ['conga', friendsFixture(FRIEND_ITEMS, undefined, 99), '', 'conga'],
    ['day', friendsFixture(FRIEND_ITEMS, { right: 9, days: 2, practised: 2 }, 41), '', 'day'],
  ];
  for (const [label, fixture, query, moment] of celebrations) {
    ({ ctx, page, errors } = await open(name, w, h, fixture, query, 7919, SAVE_KEY));
    const bf0 = await page.evaluate(friendBoxes);
    if (bf0.blurFriends) add(label, [`${bf0.blurFriends} friends in the blurred world`]);
    const t0 = Date.now();
    await answerNow(page);
    try { await page.waitForSelector(`[data-moment="${moment}"]`, { timeout: 4000 }); } catch { add(label, [`no ${moment} scene`]); await ctx.close(); continue; }
    const tScene = Date.now();
    // The scene's length from its own animations (the walk and conga cross; the day stands), for the 40% / 70% samples.
    const ms = await page.evaluate(() => {
      const m = document.querySelector('[data-role="robo-moment"]');
      const ends = document.getAnimations().filter(a => m?.contains(a.effect?.target)).map(a => a.effect.getComputedTiming().endTime).filter(Number.isFinite);
      return ends.length ? Math.max(...ends) : 4000;
    });
    const seen = new Set(), worst = {};
    const sample = async tag => {
      if (!(await page.$(`[data-moment="${moment}"]`))) return null;
      const b = await page.evaluate(friendBoxes);
      if (b.friends.length !== 3) add(`${label} ${tag}`, [`${b.friends.length} friends in the sharp picture, not 3`]);
      if (b.blurFriends) add(`${label} ${tag}`, ['friends in the blurred world']);
      if (RM ? b.waves : !b.waves) add(`${label} ${tag}`, [RM ? 'the friends wave under Reduce Motion' : 'the friends do not wave']);
      for (const f of b.friends) {
        if (f.left < -1 || f.right > w + 1 || f.top < -1 || f.bottom > h + 1) add(`${label} ${tag}`, [`${f.name} off-screen (${Math.round(f.left)},${Math.round(f.top)})-(${Math.round(f.right)},${Math.round(f.bottom)})`]);
        const fh = f.bottom - f.top;
        if (!(fh < f.door)) add(`${label} ${tag}`, [`${f.name} ${fh.toFixed(1)}px not under a door ${f.door.toFixed(1)}px`]);
        worst[f.name] = `${fh.toFixed(1)}/${f.door.toFixed(1)}px`;
      }
      for (const n of overlapNames(b)) seen.add(`${n}@${tag}`);
      return b;
    };
    await page.waitForTimeout(250);
    await shot(page, `cel-${label}`);
    // Every 250 ms for the record; at 40% and 70% an overlap fails the check.
    const start = tScene;
    for (const [frac, strict] of [[0.4, true], [0.7, true]]) {
      while (Date.now() - start < frac * ms - 260) {
        await sample(`t${Date.now() - start}`);
        await page.waitForTimeout(200);
      }
      await page.waitForTimeout(Math.max(0, frac * ms - (Date.now() - start)));
      const b = await sample(`${frac * 100}%`);
      if (b && strict && overlapNames(b).length) add(`${label} ${frac * 100}%`, [`Robo overlaps ${overlapNames(b).join(', ')}`]);
      await shot(page, `cel-${label}-${frac * 100}`);
    }
    while (await page.$(`[data-moment="${moment}"]`)) { await sample(`t${Date.now() - start}`); await page.waitForTimeout(250); if (Date.now() - t0 > 12000) break; }
    const tEnd = Date.now();
    try { await page.waitForSelector('.app[data-world-moment]', { state: 'detached', timeout: 4000 }); } catch { add(label, ['the math did not come back']); }
    const total = Date.now() - t0;
    if (total > 8000) add(label, [`the whole thing took ${total} ms (cap 8000)`]);
    if (moment === 'conga' && tEnd - tScene > 6400) add(label, [`the conga took ${tEnd - tScene} ms (cap 6400)`]);
    notes.push(`${label}: scene ${Math.round(ms)}ms, total ${total}ms, heights ${JSON.stringify(worst)}${seen.size ? `, overlaps (sampled) ${[...seen].join(' ')}` : ''}`);
    if (seen.size) add(label, [`Robo overlapped a friend while sampling: ${[...seen].join(' ')}`]);
    add(`${label} errors`, errors); await ctx.close();
  }

  const ok = issues.size === 0;
  if (!ok) failures++;
  const list = [...issues];
  console.log(`friends-${name}`.padEnd(22), ok ? 'ok' : 'FAIL', ok ? '' : '\n    ' + list.slice(0, 12).join('\n    ') + (list.length > 12 ? `\n    …+${list.length - 12}` : ''));
  console.log('    ' + notes.join('\n    '));
}

// ---- Mental-strategy hints (2026-12-15), per view in WORLD_VIEWS. Add/subtract levels 1-2 hint with a ten-frame picture
// (src/core/operations/strategyHints.ts; renderFrames draws .picture.frames > .frame > .cell into the picture host). Fixtures: the op at
// level 1 or 2 (subtraction also unlocks addition at level 9, its problems skipped), welcome null, a world (WORLD_ITEMS, nothing owed)
// so the card and Robo-with-a-world are checked too, ?shapeShare=0 (withShare adds blockShare/numberShare=0). The fact is random, so seeds
// are opened until every strategy branch has STRATEGY_SEEDS problems (default 1): add L1 count-on (on) and double (dbl), add L2 near-double
// (near) and make-10 (ten), sub L1 count-up (up), sub L2 down through 10 (down). Per problem: fresh, each Hint until the button says
// "That's every hint!" (2 or 3 per branch), rotated mid-hint and back (after hint 1), Pass, passed, then Next (the frames are gone).
// Each state runs measure() plus strategyCheck: frames inside the picture host and the viewport, 1-2 frames of exactly 10 cells, no
// frame over the problem / bubble / controls / pad / message, Robo (and his bubble) over no frame, cells >= 12px on the iPads (ip15's
// smallest printed), the card hugs union(problem anchor, picture) +-14px (CARD_PAD), the problem's digit boxes have no border (the
// frame's .cell style once leaked onto them); RM=1: nothing animates in the picture. shortCheck after each hint, and no hint before Pass
// says "= <answer>". Screenshots out/strategy-<view>-<add|sub>-L<level>-<branch>-<state>.png (first problem per branch).
const STRATEGY_SEEDS = +(process.env.STRATEGY_SEEDS ?? 1);
const STRATEGY_CASES = [['+', 1, ['on', 'dbl']], ['+', 2, ['near', 'ten']], ['-', 1, ['up']], ['-', 2, ['down']]];
const STRATEGY_HINTS = { on: 2, dbl: 2, near: 2, ten: 3, up: 2, down: 3 };
const branchOf = (op, a, b) => op === '+'
  ? (a + b <= 10 ? (a === b ? 'dbl' : 'on') : Math.abs(a - b) <= 1 ? 'near' : 'ten')
  : (a <= 10 ? 'up' : 'down');
const strategyFixture = (op, level) => ({ ...progressFor(1), unlocked: op === '+' ? ['addition'] : ['addition', 'subtraction'], welcome: null, total: 41,
  addition: { level: op === '+' ? level : 9, window: [], calibrationLeft: 0 }, subtraction: { level, window: [], calibrationLeft: 0 },
  day: { date: TODAY, right: 0, days: 3, lastDone: YESTERDAY, practised: 3 }, world: { items: WORLD_ITEMS, picksUsed: 1, offer: null } });
const factNow = page => page.evaluate(() => {
  const t = s => document.querySelector(s)?.textContent ?? '';
  const sign = t('[data-role="op"]').trim();
  return { op: sign === '+' ? '+' : sign === '−' ? '-' : sign, a: +t('[data-role="top"]').replace(/\D/g, ''), b: +t('[data-role="bottom"]').replace(/\D/g, '') };
});
const strategyCheck = ([want, minCell]) => {
  const out = [];
  const r = s => document.querySelector(s)?.getBoundingClientRect();
  const hit = (a, b) => a && b && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1;
  const inside = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
  const host = document.querySelector('[data-role="picture"]');
  // The problem's digit boxes are .cell too: none may pick up the frame's cell border.
  for (const c of document.querySelectorAll('.problem .cell:not(.scratch)')) if (getComputedStyle(c).borderTopStyle !== 'none') { out.push(`a digit box has a ${getComputedStyle(c).borderTopStyle} border`); break; }
  const frames = [...document.querySelectorAll('[data-role="picture"] > .picture.frames > .frame')];
  if (!want) { if (host.childElementCount) out.push('a picture with no hint'); return { out }; }
  if (!frames.length) return { out: ['no ten-frame'] };
  if (frames.length > 2) out.push(`${frames.length} frames`);
  const hr = host.getBoundingClientRect();
  const view = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  const bubEl = document.querySelector('[data-role="bubble"]');
  const others = [['problem', r('.problem')], ['bubble', bubEl.classList.contains('empty') ? null : bubEl.getBoundingClientRect()],
    ['controls', r('.controls')], ['pad', r('.pad')], ['message', document.querySelector('[data-role="message"]').textContent ? r('[data-role="message"]') : null]];
  const roboEl = document.querySelector('[data-role="robo"]');
  const roboOn = roboEl && !roboEl.hidden && !roboEl.hasAttribute('data-away');
  const said = document.querySelector('[data-role="robo-bubble"]');
  const robo = roboOn ? [['Robo', roboEl.getBoundingClientRect()], ["Robo's bubble", said && !said.classList.contains('empty') ? said.getBoundingClientRect() : null]] : [];
  let cellMin = Infinity;
  const kinds = [];
  for (const [i, f] of frames.entries()) {
    const fr = f.getBoundingClientRect();
    const cells = [...f.children].filter(c => c.classList.contains('cell'));
    if (cells.length !== 10 || f.childElementCount !== 10) out.push(`frame ${i} has ${cells.length} cells`);
    if (!inside(fr, hr)) out.push(`frame ${i} outside the picture host (${Math.round(fr.left - hr.left)},${Math.round(fr.top - hr.top)},${Math.round(hr.right - fr.right)},${Math.round(hr.bottom - fr.bottom)})`);
    if (!inside(fr, view)) out.push(`frame ${i} off-screen`);
    for (const [n, b] of [...others, ...robo]) if (hit(fr, b)) out.push(`frame ${i} under/over ${n}`);
    for (const c of cells) {
      const cr = c.getBoundingClientRect();
      cellMin = Math.min(cellMin, cr.width, cr.height);
      if (!inside(cr, fr)) out.push(`a cell outside frame ${i}`);
    }
    kinds.push(cells.map(c => [...c.classList].find(k => k.startsWith('cell-'))?.slice(5) ?? '?').join(''));
  }
  if (cellMin < minCell) out.push(`cells ${cellMin.toFixed(1)}px < ${minCell}`);
  // The card hugs the problem and the picture, CARD_PAD (14px) round (app.ts fitCard).
  const card = r('[data-role="world-card"]');
  if (!document.querySelector('.app').hasAttribute('data-world')) out.push('no world');
  else {
    const a = r('.problem-anchor');
    const u = { left: Math.min(a.left, hr.left), top: Math.min(a.top, hr.top), right: Math.max(a.right, hr.right), bottom: Math.max(a.bottom, hr.bottom) };
    const d = [card.left - (u.left - 14), card.top - (u.top - 14), (u.right + 14) - card.right, (u.bottom + 14) - card.bottom];
    if (d.some(x => Math.abs(x) > 1.5)) out.push(`card off by ${d.map(Math.round).join(',')}`);
    for (const [i, f] of frames.entries()) if (!inside(f.getBoundingClientRect(), card)) out.push(`frame ${i} outside the card`);
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const moving = document.getAnimations().filter(x => host.contains(x.effect?.target));
    if (moving.length) out.push(`the picture moves under Reduce Motion (${moving.length})`);
  }
  const framesBox = frames.map(f => f.getBoundingClientRect());
  const fw = Math.max(...framesBox.map(b => b.right)) - Math.min(...framesBox.map(b => b.left));
  return { out, cellMin, kinds: kinds.join('|'), hostW: hr.width, framesW: fw, cardW: card?.width ?? 0 };
};
// A VIEWS override runs it on every listed view (e.g. a phone narrower than ip15); the default is the four WORLD_VIEWS.
const STRATEGY_VIEWS = process.env.VIEWS ? views.map(([n]) => n) : WORLD_VIEWS;
const runStrategy = STRATEGY_ONLY || !(process.env.ROBO_ONLY || WORLD_ONLY || SHAPES_ONLY || BLOCKS_ONLY || NUMBERS_ONLY || FRIENDS_ONLY);
for (const [name, w, h] of runStrategy ? views.filter(([n]) => STRATEGY_VIEWS.includes(n)) : []) {
  const issues = new Set();
  const add = (tag, list) => list.forEach(i => issues.add(`${i} [${tag}]`));
  const ipad = name.startsWith('ipad');
  const minCell = ipad ? 12 : 0;
  const seen = {}, cellMins = [], widths = [];
  for (const [op, level, branches] of STRATEGY_CASES) {
    const done = Object.fromEntries(branches.map(b => [b, 0]));
    const facts = new Set();
    for (let seed = 1; branches.some(b => done[b] < STRATEGY_SEEDS); seed++) {
      if (seed > 150) { add(`${op}${level}`, [`only ${JSON.stringify(done)} after ${seed - 1} seeds`]); break; }
      let { ctx, page, errors } = await open(name, w, h, strategyFixture(op, level), '?shapeShare=0', seed * 7919 + level * 13 + (op === '-' ? 104729 : 0));
      const f = await factNow(page);
      const branch = f.op === op ? branchOf(op, f.a, f.b) : null;
      const key = `${f.a}${op}${f.b}`;
      if (!branch || !branches.includes(branch) || done[branch] >= STRATEGY_SEEDS || facts.has(key)) { await ctx.close(); continue; }
      facts.add(key);
      const first = done[branch]++ === 0;
      (seen[branch] ??= []).push(key);
      const answer = op === '+' ? f.a + f.b : f.a - f.b;
      const tagOf = s => `${key} ${branch} ${s}`;
      const shot = state => first ? page.screenshot({ path: `${OUT}/strategy-${name}-${op === '+' ? 'add' : 'sub'}-L${level}-${branch}-${state.replace(/ /g, '-')}.png` }) : null;
      const snap = async (state, want, expect = expectFor(name)) => {
        add(tagOf(state), (await page.evaluate(measure, [undefined, expect])).issues);
        const res = await page.evaluate(strategyCheck, [want, minCell]);
        add(tagOf(state), res.out);
        if (want && res.cellMin < Infinity) { cellMins.push(res.cellMin); widths.push(`${Math.round(res.framesW)}/${Math.round(res.hostW)}/${Math.round(res.cardW)}`); }
        await shot(state);
        return res;
      };
      await snap('fresh', false);
      let hints = 0, kinds1 = null;
      for (; hints < 6; hints++) {
        if (await page.$eval('[data-action="hint"]', b => b.disabled)) break;
        await page.dispatchEvent('[data-action="hint"]', 'pointerdown');
        await page.waitForTimeout(400);
        const res = await snap(`hint${hints + 1}`, true);
        add(tagOf(`hint${hints + 1}`), await page.evaluate(shortCheck));
        const said = await page.$eval('[data-role="bubble"]', e => e.textContent);
        if (new RegExp(`=\\s*${answer}(?!\\d)`).test(said)) add(tagOf(`hint${hints + 1}`), [`a hint says the answer: "${said}"`]);
        if (hints === 0) {
          kinds1 = res.kinds;
          await page.setViewportSize({ width: h, height: w });
          await page.waitForTimeout(500);
          const rot = await snap('rotated', true, null);
          if (rot.kinds !== kinds1) add(tagOf('rotated'), [`frames changed ${kinds1} -> ${rot.kinds}`]);
          await page.setViewportSize({ width: w, height: h });
          await page.waitForTimeout(500);
          const back = await snap('rotated back', true);
          if (back.kinds !== kinds1) add(tagOf('rotated back'), [`frames changed ${kinds1} -> ${back.kinds}`]);
        }
      }
      if (hints !== STRATEGY_HINTS[branch]) add(tagOf('hints'), [`${hints} hints, not ${STRATEGY_HINTS[branch]}`]);
      const btn = await page.$eval('[data-action="hint"]', b => b.textContent);
      if (!btn.includes("That's every hint!")) add(tagOf('hints'), [`the Hint button says "${btn}"`]);
      await page.dispatchEvent('[data-action="pass"]', 'pointerdown');
      await page.waitForTimeout(400);
      await snap('passing', true);
      for (let i = 0; i < 12 && !(await page.$('[data-action="next"]')); i++) await page.dispatchEvent('[data-role="bubble"]', 'pointerdown');
      await page.waitForTimeout(300);
      await snap('passed', true);
      const ghosts = await page.$$eval('[data-role="ghosts"] .ghost, [data-role="answer"] .ghost', gs => gs.map(g => g.textContent).join(''));
      if (ghosts !== String(answer)) add(tagOf('passed'), [`Pass showed "${ghosts}", not ${answer}`]);
      if (await page.$('[data-action="next"]')) {
        await page.dispatchEvent('[data-action="next"]', 'pointerdown');
        await page.waitForTimeout(400);
        if (await page.$eval('[data-role="picture"]', e => e.childElementCount)) add(tagOf('next'), ['the frames are still there after Next']);
      } else add(tagOf('passed'), ['no Next button']);
      add(tagOf('errors'), errors); await ctx.close();
    }
  }
  for (const [, , branches] of STRATEGY_CASES) for (const b of branches) if (!seen[b]) issues.add(`branch ${b} never drawn [coverage]`);
  const ok = issues.size === 0;
  if (!ok) failures++;
  const list = [...issues];
  console.log(`strategy-${name}`.padEnd(22), ok ? 'ok' : 'FAIL', Object.entries(seen).map(([b, ks]) => `${b}:${ks.join(',')}`).join(' '),
    `| cell ${cellMins.length ? `${Math.min(...cellMins).toFixed(1)}..${Math.max(...cellMins).toFixed(1)}` : '-'}px | frames/host/card px ${[...new Set(widths)].slice(0, 6).join(' ')}`,
    ok ? '' : '\n    ' + list.slice(0, SHOW).join('\n    ') + (list.length > SHOW ? `\n    …+${list.length - SHOW}` : ''));
}

await browser.close();
process.exit(failures ? 1 : 0);

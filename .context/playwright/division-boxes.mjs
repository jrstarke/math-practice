// Layout check for stacked division (short division with the remainder boxes inside the bracket) and its missing-factor view.
//   PUBLISH_PORT=5173 npm run dev     (background; stop it by pid afterwards)
//   node .context/playwright/division-boxes.mjs          (URL=..., VIEWS='[["se-tab",375,553]]', SEEDS=3 override)
// Bracket view (?factorShare=0), levels 7 and 8: each [data-scratch] is at least 44 x 44, centred in the gap between the two dividend
// digits it falls between, and hit-tests to itself at its centre; each answer box is centred over its dividend digit and drawn (the first one too); the whole
// problem is inside the screen. Missing-factor view (?factorShare=1): the line is inside the screen. Exits 1 on any failure.
import { chromium } from 'playwright';
const URL = process.env.URL ?? 'http://localhost:5173';
const SEEDS = +(process.env.SEEDS ?? 3);
const views = process.env.VIEWS ? JSON.parse(process.env.VIEWS) : [
  ['se-tab', 375, 553], ['se-standalone', 375, 647], ['ip15-tab', 393, 659], ['ip15', 393, 852],
  ['ipad102-p', 810, 1080], ['ipad102-p-tab', 810, 1005], ['ipad102-l-tab', 1080, 740], ['ipad6-p-tabs', 768, 918], ['se-land', 667, 375],
];
const today = new Date(), pad = n => String(n).padStart(2, '0');
const progressFor = level => ({
  version: 11, unlocked: ['addition', 'subtraction', 'multiplication', 'division'],
  addition: { level: 9, window: [], calibrationLeft: 0 }, subtraction: { level: 9, window: [], calibrationLeft: 0 },
  multiplication: { level: 9, window: [], calibrationLeft: 0 }, division: { level, window: [], calibrationLeft: 0 },
  welcome: { op: 'division', left: 3 }, streak: 12, bestStreak: 12, total: 12, muted: false, installTipShown: false,
  day: { date: null, right: 0, days: 0, lastDone: null, practised: 0 }, hiddenAt: Date.now(),
  world: { items: [], picksUsed: 0, offer: null },
  shapes: { addition: { level: 1, window: [], calibrationLeft: 10 }, subtraction: { level: 1, window: [], calibrationLeft: 10 } },
  blocks: { addition: { level: 1, window: [], calibrationLeft: 10 }, subtraction: { level: 1, window: [], calibrationLeft: 10 } },
});
const browser = await chromium.launch({ channel: 'chromium' });
let failures = 0;
async function open(w, h, level, factorShare, seed) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: w < 1000 });
  const page = await ctx.newPage();
  await page.addInitScript(([p, s]) => {
    localStorage.setItem('math-practice-progress-v11', JSON.stringify({ ...p, installTipShown: true }));
    let first = true; const real = Date.now; Date.now = () => (first ? (first = false, s) : real());
  }, [progressFor(level), seed]);
  await page.goto(`${URL}?shapeShare=0&blockShare=0&numberShare=0&moneyShare=0&factorShare=${factorShare}`);
  await page.waitForSelector('[data-role="answer"]', { state: 'attached' });
  await page.waitForTimeout(300);
  return { ctx, page };
}
const measure = page => page.evaluate(() => {
  const R = e => { const r = e.getBoundingClientRect(); return { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height, cx: (r.left + r.right) / 2, cy: (r.top + r.bottom) / 2 }; };
  const prob = document.querySelector('.problem.stacked-division');
  if (!prob) return { kind: document.querySelector('[data-view="missing-factor"]') ? 'factor' : 'other', line: document.querySelector('.blank-line') && R(document.querySelector('.blank-line')), vw: innerWidth };
  const digits = {}; for (const c of document.querySelectorAll('[data-role="top"] [data-col]')) digits[c.dataset.col] = R(c);
  const answers = {}; for (const c of document.querySelectorAll('[data-role="answer"] [data-col]')) answers[c.dataset.col] = { ...R(c), shadow: getComputedStyle(c).boxShadow };
  const boxes = [...document.querySelectorAll('[data-scratch]')].map(b => {
    const r = R(b); const hit = document.elementFromPoint(r.cx, r.cy);
    return { c: b.dataset.scratch, ...r, hitSelf: !!hit && (hit === b || b.contains(hit)) };
  });
  return { kind: 'bracket', prob: R(prob), digits, answers, boxes, vw: innerWidth };
});
for (const [name, w, h] of views) {
  for (const level of [7, 8]) {
    for (const [share, want] of [[0, 'bracket'], [1, 'factor']]) {
      let done = 0;
      for (let k = 0; k < SEEDS * 4 && done < SEEDS; k++) {
        const { ctx, page } = await open(w, h, level, share, 7919 + k * 104729);
        const m = await measure(page);
        await ctx.close();
        if (m.kind !== want) continue; // the picker drew a level that is not stacked
        done++;
        const bad = [];
        if (want === 'factor') {
          if (m.line.l < 0 || m.line.r > m.vw) bad.push(`line ${m.line.l.toFixed(0)}..${m.line.r.toFixed(0)} outside ${m.vw}`);
        } else {
          if (m.prob.l < 0 || m.prob.r > m.vw) bad.push(`problem ${m.prob.l.toFixed(0)}..${m.prob.r.toFixed(0)} outside ${m.vw}`);
          for (const [c, a] of Object.entries(m.answers)) {
            if (Math.abs(a.cx - m.digits[c].cx) > 1) bad.push(`answer ${c} off its digit by ${(a.cx - m.digits[c].cx).toFixed(1)}px`);
            if (a.shadow === 'none') bad.push(`answer box ${c} is drawn without its box (no shadow)`); // the first cell of an answer row used to be a blank lead cell with its look stripped
          }
          for (const b of m.boxes) {
            const left = m.digits[+b.c + 1], right = m.digits[b.c];
            const mid = (left.r + right.l) / 2;
            if (b.w < 43.5 || b.h < 43.5) bad.push(`box ${b.c} tap area ${b.w.toFixed(0)}x${b.h.toFixed(0)} < 44`);
            if (Math.abs(b.cx - mid) > 2) bad.push(`box ${b.c} centre ${b.cx.toFixed(1)} not in the gap (${mid.toFixed(1)})`);
            if (!b.hitSelf) bad.push(`box ${b.c} does not hit-test to itself`);
          }
        }
        if (bad.length) failures++;
        console.log(`${bad.length ? 'FAIL' : 'ok  '} ${name} L${level} ${want} seed${done}${bad.length ? ': ' + bad.join('; ') : ''}`);
      }
      if (done === 0) { failures++; console.log(`FAIL ${name} L${level} ${want}: no ${want} problem drawn`); }
    }
  }
}
await browser.close();
console.log(failures ? `${failures} failing` : 'all ok');
process.exit(failures ? 1 : 0);

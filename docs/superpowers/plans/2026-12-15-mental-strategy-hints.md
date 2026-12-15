# Mental-strategy hints Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Hints for the add/subtract fact levels (add 1-2, subtract 1-2) teach a mental strategy (count on, doubles, make 10, count up, down through 10) with a ten-frame picture, instead of a column carry/borrow walk.

**Architecture:** A new `strategyHints.ts` builds the `Step[]` for a fact; `additionModule.solve` / `subtractionModule.solve` call it when `p.level <= 2`. Steps gain an optional `frame: FrameState` (like `picture`), merged by `revealState`, drawn by a new `renderFrames` in `pictureView.ts` into the existing picture host.

**Tech Stack:** vanilla TypeScript, Vite, vitest (jsdom), Playwright layout flow in `.context/playwright/shots.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-15-mental-strategy-hints-design.md`

## Global Constraints

- Only add/subtract problems with `p.level` 1 or 2 and no `shape`/`form`/`sense` change. Levels 3+ keep their column hints byte-for-byte (existing solver tests stay green).
- No new problems, no ladder or progress change (progress stays v12).
- Hints stop one step short: the final step is `passOnly: true` and carries the answer's `ghosts`; no earlier step has ghosts or states the answer. Ghost digits come from `digitsOf(answer)` as in `shapeHints.ts`.
- Kid-friendly short text; subtraction uses the `−` (U+2212) sign like the existing hints.
- Reduce Motion: no animation is required; the frame only changes state between hints.
- Commits end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`.

## Review Focus

- Every fact the generator can produce at add 1-2 and subtract 1-2 yields a valid strategy (no NaN, no negative or >10 counts, a frame cell count of exactly 10 per frame). Test by looping all (a, b) the generator allows.
- No hint before the Pass step reveals the answer (ghosts empty; the typed-answer ghost count only on the passOnly step).
- Level 3+ problems and shape/block/sense problems are unchanged.
- Hint button state: "That's every hint!" appears when the passOnly step is next; Pass still auto-plays to the full answer.
- The frames fit the picture host on phone, iPad portrait and landscape (Playwright), and a rotation mid-hint keeps the picture.

---

### Task 1: Frame state in steps and revealState

**Files:**
- Modify: `src/core/operations/types.ts`, `src/core/solver.ts`
- Test: `src/core/solver.test.ts`

**Interfaces:**
- Produces: `export type FrameCell = 'a' | 'b' | 'ring' | 'gone' | 'empty'` (blue, orange, dashed outline "to count", crossed-out, blank); `export interface FrameState { frames: FrameCell[][] }` (each inner array exactly 10 cells, row-major in 2 rows of 5); `Step.frame?: FrameState`; `RevealState.frame?: FrameState`.

- [ ] **Step 1: Write the failing test** `revealState keeps the latest frame` in `solver.test.ts`: steps `[{..., frame: F1}, {..., frame: F2}, {...no frame}]`; `revealState(steps, 1).frame` is F1, `revealState(steps, 2).frame` is F2, `revealState(steps, 3).frame` is F2 (a step without a frame keeps the last one, like `picture`).
- [ ] **Step 2: Run** `npx vitest run src/core/solver.test.ts` — FAIL (types/field missing).
- [ ] **Step 3: Add the types** in `operations/types.ts` and `if (s.frame) state.frame = s.frame;` in `revealState`.
- [ ] **Step 4: Run** the same test — PASS; run `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `core: step frame state`.

### Task 2: Strategy steps for add and subtract facts

**Files:**
- Create: `src/core/operations/strategyHints.ts`, `src/core/operations/strategyHints.test.ts`
- Modify: `src/core/operations/addition.ts`, `src/core/operations/subtraction.ts` (solve: `p.level <= 2 ? solveStrategy(p) : <existing>`)

**Interfaces:**
- Consumes: `Step`, `FrameState`, `FrameCell` (Task 1), `digitsOf`, `answerOf` from `../arith`.
- Produces: `export function solveStrategy(p: Problem): Step[]` (p.op is '+' or '-', level 1 or 2).

Rules (strategy chosen by the values; `big = max(a,b)`, `small = min(a,b)` for addition):
- **Add, sum <= 10, a === b:** 2 hints then passOnly. 1: "`a + a` is a double: two groups of `a`." (frame: `a` cells 'a', then `a` cells 'b'); 2: "What is double `a`? Count them all."
- **Add, sum <= 10, a !== b:** 1: "Start at the bigger number, `big`. Then count on `small` more." (frame: `big` 'a', rest 'empty'); 2: "Count on `small` more from `big`. Say each number as you go!" (frame: `big` 'a', `small` 'b').
- **Add, sum 11-18, |a-b| <= 1 (double or near double), lo = min:** 1: "`a + b` is a double or almost: what is `lo` + `lo`?" (frames of `lo` 'a' then `lo` 'b', continuing into a second frame); 2: if a === b "Double `lo`: count them all." else "`lo` + `lo` = `2*lo`, and `hi` is 1 more than `lo`. So add 1 more." (frames add one more 'b').
- **Add, sum 11-18 otherwise (make 10):** `need = 10 - big`, `left = small - need`. 1: "Start with `big`. How many more make 10?" (frames: [`big` 'a' + rest 'empty', `small` 'b' + rest 'empty']); 2: "`big` needs `need` more to make 10. Take `need` from the `small`." (frame 1 full: `big` 'a' + `need` 'b'; frame 2: `left` 'b', `need` 'gone', rest 'empty'); 3: "`big` + `need` = 10, and `left` is left over. What is 10 + `left`?"
- **Subtract, a <= 10:** 1: "Think of it as adding: what do I add to `b` to get `a`?" (frame: `b` 'a', rest 'empty'); 2: "Start at `b` and count up to `a`. How many steps did you take?" (frame: `b` 'a' then `a-b` 'ring').
- **Subtract, a 11-18:** `t = a - 10`, `left = b - t`. 1: "Go down to 10 first: take away `t`." (frames: [10 'a', `t` 'gone' of the teens frame as 'a' then 'gone']); 2: "`a` − `t` = 10. You still have `left` more to take away." ; 3: "10 − `left` = ?" (frame: 10 cells with `left` 'gone').
- Each strategy ends with one `passOnly` step: text `"<expr> = <answer>."` style, `ghosts` for the answer digits, keeping the last frame.

- [ ] **Step 1: Write the failing tests** in `strategyHints.test.ts` (pin exact texts for these examples):
  - `solveStrategy({op:'+',a:8,b:5,level:2})` texts: step 1 `"Start with 8. How many more make 10?"`, step 2 `"8 needs 2 more to make 10. Take 2 from the 5."`, step 3 `"8 + 2 = 10, and 3 is left over. What is 10 + 3?"`; step 4 is passOnly with ghosts `[{column:0,digit:3},{column:1,digit:1}]`.
  - `6 + 7` (near double): step 1 `"6 + 7 is a double or almost: what is 6 + 6?"` Also `6 + 6`, `4 + 4` (level 1 double), `3 + 4` (count on, bigger first = 4), `9 − 4` (level 1), `13 − 6` (step texts `"Go down to 10 first: take away 3."`, `"13 − 3 = 10. You still have 3 more to take away."`, `"10 − 3 = ?"`).
  - Property test: for every (a,b) with level-1/2 generation ranges (add L1 `a 1-9, b 1..10-a`; add L2 `a 2-9, b 11-a..9`; sub L1 `a 1-10, b 1..min(9,a)`; sub L2 `a 11-18, b a-9..9`): every step except the last has `ghosts: []`; the last is `passOnly` with ghost digits equal to the answer; each `frame.frames[i]` has length 10 and only valid cells; each step's text has no `NaN`/`undefined`.
  - `solve({op:'+',a:47,b:38,level:6})` is unchanged (existing solver test stays green) and `solve` of a shape problem is unchanged.
- [ ] **Step 2: Run** `npx vitest run src/core/operations/strategyHints.test.ts` — FAIL.
- [ ] **Step 3: Implement** `solveStrategy` (signature above; helper `frame(cells...)` builders; wording exactly as in the tests) and wire the two modules' `solve`.
- [ ] **Step 4: Run** `npx vitest run src/core` — PASS; `npx tsc --noEmit`.
- [ ] **Step 5: Commit** `core: mental-strategy hints for add/subtract facts`.

### Task 3: Draw the ten-frame and wire the app

**Files:**
- Modify: `src/ui/pictureView.ts`, `src/styles.css`, `src/ui/app.ts` (line ~498 `renderPicture(pictureHost, ...)`), `src/ui/hints.test.ts`
- Create: `src/ui/frames.test.ts`

**Interfaces:**
- Consumes: `FrameState`, `RevealState.frame` (Task 1); steps from Task 2.
- Produces: `export function renderFrames(container: HTMLElement, state: FrameState | null): void` (clears the container on null).

- [ ] **Step 1: Write the failing tests** in `frames.test.ts` (jsdom): `renderFrames` of two frames makes two `.frame` elements each with 10 `.cell` children and the cell classes `cell-a`, `cell-b`, `cell-ring`, `cell-gone`, `cell-empty`; null clears the container. In `hints.test.ts`: a level-2 problem forced with a seeded `setup` (use the level-6 pattern but with `level: 2` in progress for `addition`) shows `.frame` elements after hint 1 and, after all hints, the Hint button reads "That's every hint!" and the ghost answer is not yet shown; after Pass the ghost answer shows. Update the existing test `each hint tap reveals one step and the button disables at the end` if it relies on the old fact hints (it may need the level-6 progress; keep its intent).
- [ ] **Step 2: Run** `npx vitest run src/ui` — FAIL.
- [ ] **Step 3: Implement** `renderFrames` (wrap in `.picture.frames` and call `fitPicture`; cells coloured with the blocks' two accent colours; `gone` is faded with a diagonal cross; `ring` is a dashed outline) and in `app.ts` call `reveal.frame ? renderFrames(pictureHost, reveal.frame) : renderPicture(pictureHost, reveal.picture ?? null)`. No animation (Reduce Motion safe).
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit && npm run build` — PASS.
- [ ] **Step 5: Commit** `ui: ten-frame hint picture`.

### Task 4: Layout check and notes

**Files:**
- Modify: `.context/playwright/shots.mjs` (a `STRATEGY_ONLY=1` flow), `.context/running.md` (item 13), `.context/decisions.md`, `.context/wip.md`

- [ ] **Step 1:** Add the flow, following the `NUMBERS_ONLY`/`FRIENDS_ONLY` pattern: on the four views, for add L2 (8 + 5), add L1, sub L2 (13 − 6), sub L1, tap Hint to the end; at each state assert the frames sit inside the picture host, do not overlap the problem, the Hint/Pass controls or the number pad, the bubble fits, and rotating mid-hint keeps the picture. Screenshots `out/strategy-<view>-<state>.png`.
- [ ] **Step 2: Run** (Playwright chromium per running.md) and `RM=1`; exit 0. Fix any overlap in `renderFrames` sizing.
- [ ] **Step 3:** Record the design and the check in `.context/*` (decisions, running item 13, wip: built on feat/strategy-hints, not pushed).
- [ ] **Step 4: Run** `npx vitest run && npm run build`. **Commit** `test: layout check for strategy hints; notes`.

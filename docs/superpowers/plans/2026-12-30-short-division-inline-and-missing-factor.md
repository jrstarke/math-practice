# Short division inline and the missing-factor view: Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Stacked division draws its small remainder boxes inside the bracket (Wikipedia short-division notation), and about 1 in 3 stacked division problems is shown as a one-line missing factor, `3 × ▢▢ = 516`.

**Architecture:** The missing-factor form is a display flag on the division problem (`asFactor`), set in `nextProblem` after the problem is picked, so scoring, hints, entry, Pass and progress are untouched. It gets its own small view that reuses the blank-problem answer boxes. The short-division view is rewritten so the small boxes live in an overlay layer inside the bracket row, leaving `[data-role="top"]` holding only the dividend digits.

**Tech Stack:** TypeScript, Vite, Vitest (jsdom for views), Playwright layout scripts in `.context/playwright/`.

**Spec:** `docs/superpowers/specs/2026-12-30-short-division-inline-and-missing-factor-design.md` (approved 2026-12-30). Builds on `docs/superpowers/specs/2026-12-24-stacked-mult-div-design.md`.

## Global Constraints
- Branch `feat/short-division-inline` (cut from `feat/stacked-mult-div`; `main` and prod do not have the stacked work yet). No push without asking; dev only when the user says so.
- Only the final answer is scored. Small boxes are optional and never checked. Answer entry is unchanged (fills from the right, a lone `0` is replaced by the next key).
- Division facts (and the division of x10 / x100) stay on one line as `42 ÷ 6 = ▢`; multiplication is unchanged; stacked multiplication keeps its carry boxes above the numbers.
- The missing-factor form applies only when `isStacked(p)` and `p.op === '÷'`. It adds no ladder, no progress field and no migration. `Problem.shape` stays an add/subtract concept and is not used for it.
- `data-role="top"`, `"bottom"` and `"op"` exist in every layout (tests, `testUtil.current()` and `shots.mjs` read them). `top` text must stay the dividend digits only (so small-box text must never sit inside it), `bottom` the divisor, `op` `÷` (hidden when the visible sign is `×`).
- Hint ghost digits are numbered by place from the right (`data-col`) and must still line up over the answer boxes.
- Each small box has a tap area of at least 44 x 44 CSS px, extending downward or sideways, never up over the answer boxes.
- Dev-only URL parameter `?factorShare=<0..1>` like `shapeShare`; the layout check sets it explicitly.

## Review Focus
1. Division facts, division levels 1-6 and 9 and every other op never get `asFactor`, even at share 1. (Task 1)
2. With share 0 `nextProblem` draws exactly as before (no extra rng draw), and `testUtil.setup` defaults to share 0 so no existing seeded test shifts. (Task 1)
3. Missing factor: a 3-digit answer (`3 × ▢▢▢ = 516`) works; Pass fills the boxes; a wrong then right answer works; a hint opens without error; `current()` still reads `a ÷ b`. (Task 2)
4. A column with a first digit smaller than the divisor (`345 ÷ 5 = 69`) leaves the first answer box empty and the small boxes still sit before the 4 and the 5. (Task 3)
5. Typing in a small box never changes what `[data-role="top"]` reads, and a tap anywhere on a small box (its inner box included) focuses it. (Task 3)
6. The new row (gaps included) fits the narrowest view (se) at level 8, and the hint picture still has room. (Task 4)

---

### Task 1: The flag, the share, and the dev parameter

**Files:**
- Modify: `src/core/types.ts` (add `asFactor?: true` to `Problem`)
- Modify: `src/core/stacked.ts` (add `FACTOR_SHARE`)
- Modify: `src/core/session.ts` (`nextProblem`)
- Modify: `src/ui/app.ts` (`AppDeps.factorShare`, pass it on), `src/main.ts` (`devShare` accepts `'factorShare'`), `src/ui/testUtil.ts` (`setup` defaults `factorShare: 0`)
- Test: `src/core/session.test.ts` (or `src/core/stacked.test.ts`, whichever already builds a `Progress` for `nextProblem`)

**Interfaces:**
- Produces: `Problem.asFactor?: true`; `export const FACTOR_SHARE = 1 / 3` in `core/stacked.ts`; `nextProblem(p, recent, rng, shapeShare?, blockShare?, numberShare?, moneyShare?, factorShare: number = FACTOR_SHARE): Problem` (new last parameter); `AppDeps.factorShare?: number`.
- The flag is set after the repeat check loop on the final `generate` path only: if `op === '÷' && factorShare > 0 && isStacked(problem) && rng() < factorShare` return `{ ...problem, asFactor: true }`. One draw, only then. `same()` is unchanged (a division shown either way is the same problem for the repeat check).

- [ ] **Step 1: Write the failing tests.** Use a progress with only division unlocked (copy the `stackedOnly` shape from `src/ui/app.test.ts`: `{...defaultProgress(), unlocked: ['division'], division: { level, window: [], calibrationLeft: 0 }}`) and `mulberry32`. Tests:
  - `factorShare` 1 at division level 8: over 100 seeds every problem returned by `nextProblem(..., 1)` with `isStacked(p)` has `asFactor === true`, and at least 20 of them are stacked.
  - `factorShare` 1 at division level 1 and at level 9 (whatever `isStacked` says is false): `asFactor` is `undefined` on every problem; same for a multiplication-only progress at level 8 and an addition-only progress.
  - `factorShare` 0: `asFactor` is `undefined` for 100 seeds, and the number of `rng()` calls equals the number with the same call before this change. Prove it by wrapping `mulberry32(seed)` in a counter and asserting the count for `factorShare` 0 is less than the count for `factorShare` 1 by exactly 1 on a seed that yields a stacked division problem.
  - Default share: the default argument equals `FACTOR_SHARE` (1/3): over 600 seeds at level 8 between 25% and 42% of the stacked problems carry `asFactor`.
- [ ] **Step 2: Run** `npx vitest run src/core` and read the failures (RED: no `asFactor`, no `FACTOR_SHARE`).
- [ ] **Step 3: Implement** the type field, `FACTOR_SHARE`, the `nextProblem` parameter and branch, `AppDeps.factorShare` (passed as the 8th argument at `src/ui/app.ts:530`, `deps.factorShare ?? FACTOR_SHARE`), `devShare('factorShare')` in `src/main.ts` (extend the name union and the doc comment) and `main.ts` passing it, and `factorShare: 0` in the `mountApp` defaults in `testUtil.setup`.
- [ ] **Step 4: Run** `npx vitest run src/core src/ui` (all pass; any seeded app test that shifts means `testUtil` default was missed). Then `npm run build`. Expected: green and clean.
- [ ] **Step 5: Commit** (`git add` the files above; message `missing factor: the flag, the share and the dev parameter`).

### Task 2: The missing-factor view

**Files:**
- Modify: `src/ui/blankProblemView.ts` (extract the answer-box builder), `src/ui/app.ts` (`renderFn` and `data-stacked`)
- Create: `src/ui/missingFactorView.ts`, `src/ui/missingFactorView.test.ts`
- Test: `src/ui/app.test.ts`

**Interfaces:**
- Consumes: `Problem.asFactor` (Task 1), `ProblemViewModel` (`problemView.ts`).
- Produces: `export function blankAnswerBoxes(vm: ProblemViewModel): { blank: HTMLElement; cols: number }` exported from `blankProblemView.ts` (a pure move of the ghost row, answer row and `.answer-wrap.blank-wrap` wrapper that `renderBlankProblem` builds today; `renderBlankProblem` calls it, behaviour unchanged); `export function renderMissingFactor(container: HTMLElement, vm: ProblemViewModel): void`.
- The line, left to right: the divisor as `<span class="term" data-role="bottom">`, a `×` (`<span class="op">`, no data-role), the `blank` answer boxes, `=`, the dividend as `<span class="term" data-role="top">`; plus a hidden `<span class="div-op-hidden" data-role="op">÷</span>`. Root `div.problem.blank-problem` with `data-view="missing-factor"` and `--units` computed like the blank view (`chars = cols + digits(b) + digits(a)`, `units = chars * 0.85 + 2 * 1.5`). No `data-shape`, `data-a` or `data-b` (so `testUtil.current()` takes the plain path and reads `a ÷ b`). Box count is `maxAnswerLength(p)`, so it never hints at the answer.

- [ ] **Step 1: Write the failing tests.**
  - `missingFactorView.test.ts` (jsdom, a helper like the one in `stackedDivisionView.test.ts`): for `516 ÷ 3` (level 8) the line text reads `3×` then boxes then `=516`; `[data-role="top"]` text `516`, `bottom` `3`, `op` `÷`; 3 answer cells with `data-col` `2,1,0`; typed `172` shows `1,7,2`; ghosts `{2: 1}` show in the ghost row; for `72 ÷ 3` (level 7) 2 boxes.
  - `app.test.ts`: with `setup(seed, { factorShare: 1 }, stackedOnly('division', 8))` the page has `.blank-problem[data-view="missing-factor"]` and no `.stacked-division`; `s.current()` is `{ a, b, op: '÷' }`; typing `s.correctAnswer()` and Check saves `streak` 1; a wrong answer then the right one works (`wrongSubmits` 1); Pass fills the boxes with the answer; a hint (`[data-action="hint"]`) opens without throwing and the picture host exists; `problemArea` has no `data-stacked` attribute while a missing-factor problem shows and has it for a bracket problem (`factorShare: 0`).
  - `app.test.ts`: `setup(seed, { factorShare: 1 }, ...)` at division level 1 (a fact) still draws `.horizontal`-style `42 ÷ 6 = ▢` (no `data-view="missing-factor"`).
- [ ] **Step 2: Run** `npx vitest run src/ui/missingFactorView.test.ts src/ui/app.test.ts` (RED: module missing).
- [ ] **Step 3: Implement** `blankAnswerBoxes` (move, then run the existing blank tests: they must stay green), `renderMissingFactor`, the `renderFn` branch `problem.asFactor ? renderMissingFactor` placed after the `problem.shape ? renderBlankProblem` branch and before the horizontal branch, and `problemArea.toggleAttribute('data-stacked', isStacked(problem) && !problem.asFactor)`.
- [ ] **Step 4: Run** `npx vitest run src/ui src/core` then `npm run build`. Expected: green and clean.
- [ ] **Step 5: Commit** (`missing factor: the one-line view`).

### Task 3: Remainder boxes inside the bracket

**Files:**
- Modify: `src/ui/stackedDivisionView.ts`, `src/styles.css`
- Test: `src/ui/stackedDivisionView.test.ts`, `src/ui/app.test.ts` (existing stacked-division tests must keep passing unchanged)

**Interfaces:**
- Consumes: `scratchColumns(p)` (unchanged: columns `0..n-2`, the digit each remainder joins), the `data-scratch` click path in `app.ts` (`closest('[data-scratch]')`).
- Produces: `renderStackedDivision(container, vm)` with this structure: `.problem.stacked-division` containing `.answer-wrap` (ghost row and answer row, no lead cell, offset right by the divisor's width so the digits still line up) and `.div-line` (`position: relative`). `.div-line` holds the divisor (`data-role="bottom"`), the hidden `÷` (`data-role="op"`), the dividend row (`data-role="top"`, only the digit `.cell`s) and a sibling `.scratch-layer` (absolutely positioned over the dividend row, same columns). The rows that carry digits use `column-gap: var(--gap)` with `--gap: calc(var(--cell) * 0.45)` so the answer boxes and the dividend digits keep the same x. In `.scratch-layer`, for each column `c` in `scratchColumns(p)` there is `<span class="scratch inline [focused]" data-scratch="c"><span class="scratch-box">text</span></span>`, positioned centred in the gap before the digit of place `c` and at the top of the row, just under the bar (raised, upper-right of the previous digit). `.scratch.inline` is the 44 x 44 px tap target (transparent: no border or fill of its own); `.scratch-box` draws the dashed box (about `0.42 * var(--cell)` square, the existing dashed look); `.scratch.inline.focused .scratch-box` draws the focused look. No scratch row any more.

- [ ] **Step 1: Write the failing tests** (update `stackedDivisionView.test.ts`, keep its other tests):
  - `516 ÷ 3`: `[data-role="top"]` contains only the three digit cells and its text is `516`; two `[data-scratch]` elements exist, are not descendants of `[data-role="top"]`, and `dataset.scratch` in left-to-right DOM order is `['1','0']`; answer cells `data-col` are `2,1,0`.
  - Typing into a small box (`scratch: { 1: '2' }` in the entry) leaves `[data-role="top"]` text `516` and shows `2` as the box's text (`textContent` of the `data-scratch` element); focused entry puts `focused` on the `data-scratch` element, not only the inner box.
  - `72 ÷ 3` has one small box (`data-scratch="0"`); `345 ÷ 5` with answer `69` shows answer cells `['', '6', '9']` and still two boxes.
  - Pointer path (app test): `pointerdown` dispatched on the inner `.scratch-box` of `[data-scratch="1"]` focuses it (the existing app test dispatches on the `data-scratch` element; add this one).
  - The existing stacked-division app tests (empty first box, inner zero, `0` then `2`, optional boxes) pass unchanged.
- [ ] **Step 2: Run** `npx vitest run src/ui/stackedDivisionView.test.ts src/ui/app.test.ts` (RED on the structure tests).
- [ ] **Step 3: Implement** the view and CSS. Remove the now-unused `.scratch-row` use from this view only (`.scratch-row` stays for the column layout). Keep `.row.dividend`'s bracket border and `margin-left: -6px`; recheck that the dividend digits sit under the answer boxes with the gap.
- [ ] **Step 4: Run** `npx vitest run src/ui src/core` then `npm run build`. Expected: green and clean.
- [ ] **Step 5: Commit** (`short division: the remainder boxes inside the bracket`).

### Task 4: Layout check on the four views

**Files:**
- Modify: `.context/playwright/shots.mjs` (the `withShare` list at line 24 adds `'factorShare'`, defaulting to `process.env.FACTOR_SHARE ?? '0'`)
- Create: `.context/playwright/division-boxes.mjs`
- Modify: `.context/running.md` (how to run it)

**Interfaces:**
- `division-boxes.mjs`: for each of the four views in `shots.mjs` (her `ipad102-p`, `ipad102-p-tab`, `ip15` and `se-tab` at least, plus se-standalone), open division level 7 and 8 with `?factorShare=0`, and assert for each `[data-scratch]`: its rect is at least 44 x 44; its centre x lies between the centres of the two dividend digits it falls between (the digit before and the digit of place `c`); and each answer box centre x equals the dividend digit centre x of the same `data-col` within 1px. Print a table and exit non-zero on any failure.

- [ ] **Step 1: Write `division-boxes.mjs`** reusing `shots.mjs`'s view list and progress seeding (export the pieces or copy the minimal seed code; do not duplicate the whole file).
- [ ] **Step 2: Run** the dev server (a port you start, stop it by pid afterwards), then `LEVELS='[7,8]' SEEDS=3 OP='÷' FACTOR_SHARE=0 node .context/playwright/shots.mjs`, the same with `FACTOR_SHARE=1`, and `node .context/playwright/division-boxes.mjs`. Expected: no new failures against the known ones (se-tab `cell 31<38`; the three accepted small `picture clipped` cases for ×); the new alignment and tap-size checks pass. View `D8-ipad102-p.png` and the se-tab image once. If the 44 px target or the alignment fails, fix `styles.css` and rerun; if a view fails for width, reduce `--gap` (not below `0.35 * var(--cell)`) before touching anything else.
- [ ] **Step 3: Commit** (`layout check for the inline remainder boxes and the missing factor`).

### Task 5: Notes, review, and stop

**Files:**
- Modify: `docs/superpowers/specs/2026-12-30-short-division-inline-and-missing-factor-design.md` (Status: BUILT on `feat/short-division-inline`, awaiting dev check), `.context/decisions.md`, `.context/wip.md`, `.context/running.md` if not done in Task 4

- [ ] **Step 1: Update the notes.** `decisions.md`: the Wikipedia placement choice and why (the teacher's convention carries little weight; five placements were compared; gap columns rejected for the ghost-digit numbering), the missing-factor view (option 1 of three, display only, 1 in 3), and that the missing-factor use is ahead of Grade 4 in BC. `wip.md`: new top "RESUME HERE" entry: built on the branch, not pushed, the iPad check owed (small boxes tappable, empty first box, factor view). Mention the worksheet trial for layouts is the user's, with the artifact link in this conversation only if the user wants it recorded.
- [ ] **Step 2: Full checks.** `npm test` (all files pass), `npm run build`, `git status` clean.
- [ ] **Step 3: Whole-branch review.** Run the review the way executing-plans says (a fresh reviewer on the most capable model the user allows; the project rule is a `code-review` pass at high effort before any PR), fix real findings test-first, and list deferred minors.
- [ ] **Step 4: Stop.** Do not push or merge. Tell the user the branch name and commits, that dev is unchanged, and ask whether to push to dev.

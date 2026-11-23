# Block Problems Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add/sub problems can be shown as base-ten blocks and answered by typing a number or by tapping one of three block pictures, on a block ladder of its own.

**Architecture:** A `form` on `Problem` (like `shape`) marks a block problem. A new pure module `src/core/blocks.ts` builds them (numbers from a stage table, three canonical-valued choices for tap forms). `nextProblem` draws shapes first (unchanged), then 1 in 4 of the rest becomes a block form. A second ladder `Progress.blocks` (progress v11) scores them. A new view `src/ui/blockProblemView.ts` draws the question and the three-picture answer row; `app.ts` swaps the number pad for the choices on tap forms and shares the right/wrong handling with typed answers.

**Tech Stack:** TypeScript, vitest (jsdom), Playwright layout check (`.context/playwright/shots.mjs`), no new dependencies.

**Spec:** `docs/superpowers/specs/2026-11-23-block-problems-design.md` (follows the pattern of `docs/superpowers/specs/2026-11-20-blank-shapes-design.md`; read `src/core/shapes.ts`, `src/core/shapeTables.ts`, `src/ui/blankProblemView.ts`, `src/core/operations/shapeHints.ts` first, each block piece mirrors a shape piece).

## Global Constraints

- Forms are exactly `'blocks-number' | 'blocks-blocks' | 'number-blocks'`. Add/sub only. A problem never has both `shape` and `form`.
- Block stages (3): stage 1 uses arithmetic levels `[1, 2]`, stage 2 `[3, 4]`, stage 3 `[5, 6]`. Results are always 0..99. No hundreds, no ×, ÷.
- Stage cap: arithmetic level 1-2 → stage 1, 3-4 → stage 2, 5 or more → stage 3. Numbers come from the stage's levels that are `<=` her arithmetic level. `BLOCK_MAX_STAGE = 3`.
- Frequency: `BLOCK_SHARE = 1 / 4` of the add/sub problems that are not shapes (about 1 in 6 of all); shape share stays `1 / 3`, drawn first. Forms chosen evenly. Stage mix as for shapes (`pickLevel` with the cap: 70% current, 20% below, 10% above). No block form during the welcome after an unlock.
- Tap forms: three choices, all canonical block pictures (at most 9 squares per place), distinct, each value 0..99, one equals `resultOf(problem)`, the correct one at a random position. Wrong ones come from: tens and ones swapped (when the digits differ), result ± 10, result ± 1.
- A tap is the answer at once (no ✓). Wrong tap: the picture dims and is disabled, "wrong" feedback as for a typed answer, she picks again. Exactly one dim hint on tap forms (dims one wrong picture); then only Pass shows the answer.
- Block misses move only `Progress.blocks`; never the arithmetic ladder. Streak, total, day streak, Robo, world as today.
- Progress v11, key `math-practice-progress-v11`; v10 key read once and never written; every existing field kept.
- Her iPad is the target: 810pt wide portrait, plus landscape; rotation must not break the layout. Three choices fit across.
- Existing tests, `tsc`, and the existing Playwright flows must stay green.

## Review Focus

- A result of 0 or 99 (or any value near the ends) still yields two valid, distinct wrong choices (Task 1).
- Tapping an already-dimmed or already-wrong choice does nothing, and tapping after the answer is right or passed does nothing (Task 6).
- Digit keys and ✓ on the keyboard do nothing on a tap form, and a tap does nothing on a typed form (Task 6).
- Pass on a tap form scores once, shows the right picture, and the hint never dims the right one (Tasks 4 and 6).
- A v10 save (and older) loads with fresh block ladders and a rolled-back build still finds its v10 key (Task 2).
- Rotating with choices on screen keeps three pictures across with nothing overlapping (Task 7).

---

### Task 1: Block problem core (types, tables, builder, validation)

**Files:**
- Modify: `src/core/types.ts`, `src/core/adaptive.ts`, `src/core/levels.ts`
- Create: `src/core/blockTables.ts`, `src/core/blocks.ts`
- Test: `src/core/blocks.test.ts`, `src/core/levels.test.ts` (add cases)

**Interfaces:**
- Produces (`types.ts`): `export type Form = 'blocks-number' | 'blocks-blocks' | 'number-blocks';` and on `Problem`: `form?: Form; choices?: number[];` (`stage` is shared with shapes: for a form it is the block stage). `choices` is present exactly for the two tap forms.
- Produces (`adaptive.ts`): `export const BLOCK_MAX_STAGE = 3;`
- Produces (`blockTables.ts`): `blockLevelsFor(stage: number): number[]` (`1→[1,2]`, `2→[3,4]`, `3→[5,6]`, else `[]`); `FORMS: Form[]`; `isTapForm(f: Form | undefined): boolean` (true for `blocks-blocks` and `number-blocks`).
- Produces (`blocks.ts`): `BLOCK_SHARE = 1/4`; `blockStageCap(p: Progress, key: ShapeKey): number`; `blockChoices(result: number, rng: Rng): number[]`; `makeBlockProblem(op: '+' | '-', stage: number, arithLevel: number, rng: Rng): Problem`.
- Produces (`levels.ts`): `matchesLevel` also validates form problems.
- Consumes: `generate(op, level, rng)` (`generator.ts`), `resultOf` (`arith.ts`), `Progress`, `ShapeKey` (`progress.ts`).

- [ ] **Step 1: Write failing tests** in `blocks.test.ts` (use `mulberry`-style seeded rng from `rng.ts` as `shapes.test.ts` does): (a) `blockChoices(r, rng)` for every `r` in 0..99 and 50 seeds returns 3 distinct integers in 0..99 that include `r`; (b) for `r = 34` and many seeds the wrong choices are always drawn from `{43, 24, 44, 33, 35}`; (c) the position of `r` varies across seeds (appears in all three slots); (d) `makeBlockProblem` over every op × stage × arithLevel ≥ the stage's minimum level × 200 seeds: `matchesLevel` is true, `level` ∈ `blockLevelsFor(stage)` and `<= arithLevel`, `shape` undefined, `stage` set, `form` ∈ FORMS, `choices` defined iff `isTapForm(form)`, all three forms occur, `resultOf(p)` in 0..99; (e) `blockStageCap`: level 1,2 → 1; 3,4 → 2; 5..9 → 3. In `levels.test.ts` add: `matchesLevel` rejects a form problem with a shape, with stage 0 or 4, with a level outside the stage, a tap form without `choices`, `choices` not containing the result, duplicate choices, a value above 99, and `choices` on `blocks-number`.
- [ ] **Step 2: Run** `npx vitest run src/core/blocks.test.ts src/core/levels.test.ts` — expect FAIL (modules missing).
- [ ] **Step 3: Implement** the interfaces above. `makeBlockProblem` draws in this fixed order: the level from `blockLevelsFor(stage).filter(l => l <= arithLevel)`; the base via `generate`; the form from `FORMS`; for tap forms `blockChoices`. `blockChoices` builds the candidate list (swapped digits when tens ≠ ones and result ≥ 10; `r+10`, `r-10`, `r+1`, `r-1`), drops invalid ones (outside 0..99 or equal to `r`), picks two distinct at random, then shuffles with `r`. Extend `matchesLevel` after the shape branch as described in the tests; leave non-form behaviour untouched.
- [ ] **Step 4: Run** the same command plus `npx tsc --noEmit` — expect PASS and no type errors.
- [ ] **Step 5: Commit** `git add src/core && git commit -m "feat: block problem core (forms, stage table, choices)"`.

### Task 2: Progress v11 and storage migration

**Files:**
- Modify: `src/core/progress.ts`, `src/storage.ts`, and every test fixture or helper that builds `version: 10` progress (`grep -rn "version: 10\|progress-v10" src .context/playwright`)
- Test: `src/storage.test.ts`

**Interfaces:**
- Produces: `Progress.version: 11`; `Progress.blocks: Record<ShapeKey, OpState>` (`defaultProgress()` gives `{ addition: initialOpState(), subtraction: initialOpState() }`); `STORAGE_KEY = 'math-practice-progress-v11'`; `V10_STORAGE_KEY = 'math-practice-progress-v10'`.
- Consumes: `BLOCK_MAX_STAGE` (Task 1), the v10 shape of progress (current `Progress`).

- [ ] **Step 1: Write failing tests** in `storage.test.ts`: (a) a saved v10 record (use the existing v10 fixture shape) under the v10 key loads as version 11 with every other field equal and `blocks` equal to fresh ladders; (b) loading never writes the v10 key and `save` writes only the v11 key; (c) a v9 (and v1) record still upgrades through to v11; (d) a v11 record whose `blocks.addition.level` is 4 (above `BLOCK_MAX_STAGE`) or missing is rejected (falls to the v10 read, or default if none); (e) `defaultProgress().version === 11`.
- [ ] **Step 2: Run** `npx vitest run src/storage.test.ts` — expect FAIL.
- [ ] **Step 3: Implement.** Rename the current `Progress` shape to a `ProgressV10` type in `storage.ts` (the `Omit<Progress, 'version' | 'blocks'> & { version: 10 }` pattern used for earlier versions), add `isValidProgressV10`, `upgradeV10(p: ProgressV10): Progress` (adds `blocks`, version 11), `isValidBlocks` (like `isValidShapes` with `BLOCK_MAX_STAGE`), make `isValidProgress` check version 11 and `blocks`. In `createStore().load` add the v10 branch before v9 and wrap every existing `upgradeV9(...)` result in `upgradeV10(...)`; `upgradeV9` now returns `ProgressV10`. Update every fixture found by the grep to version 11 with `blocks`.
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit` — expect all existing tests PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: progress v11 with block ladders"`.

### Task 3: Session: drawing block problems and scoring them

**Files:**
- Modify: `src/core/session.ts`
- Test: `src/core/session.test.ts`

**Interfaces:**
- Produces: `nextProblem(p, recent, rng, shapeShare = SHAPE_SHARE, blockShare = BLOCK_SHARE): Problem`; `recordResult` unchanged signature; `same()` also compares `form`.
- Consumes: `makeBlockProblem`, `blockStageCap`, `BLOCK_SHARE` (Task 1); `Progress.blocks` (Task 2).

- [ ] **Step 1: Write failing tests:** (a) with `shapeShare = 0, blockShare = 1`, an addition `nextProblem` returns a problem with `form` set, `stage <= blockStageCap`, and for a ×/÷ op or a welcoming op it returns an ordinary problem; (b) with `blockShare = 0` the output and rng consumption equal today's (assert the same problems as before the change for a fixed seed list); (c) shape draw still wins: `shapeShare = 1, blockShare = 1` returns a shape problem with no `form`; (d) over 6000 draws at default shares for addition at level 5, about 1/3 shapes, about 1/6 block forms, about 1/2 ordinary (each within ±3 points); (e) `recordResult` on a form problem at the current block stage updates only `progress.blocks[key]` (arithmetic `addition` state deep-equal to before; a miss never lowers it; a clean answer never raises it), and a form problem not at the current block stage changes no ladder; (f) the repeat check treats the same `a, b` in two different forms as different problems.
- [ ] **Step 2: Run** `npx vitest run src/core/session.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** in `nextProblem`: after the shape branch, `if ((op === '+' || op === '-') && blockShare > 0 && !welcoming && rng() < blockShare)` build with the cap exactly as the shape branch does (`pickLevel(p.blocks[sk], rng, cap)`), with the same retry loop. Add the `problem.form` branch in `recordResult` next to the `problem.shape` branch, using `p.blocks[sk]` and `blockStageCap`. Fix existing tests whose seeded rng order changed by passing `blockShare = 0`.
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit` — expect PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: draw and score block problems"`.

### Task 4: Hints for block problems

**Files:**
- Modify: `src/core/operations/types.ts` (Step, RevealState), `src/core/solver.ts`
- Create: `src/core/operations/blockHints.ts`
- Test: `src/core/operations/blockHints.test.ts`, `src/core/solver.test.ts` (add cases)

**Interfaces:**
- Produces: `Step.dim?: number` (a choice value to dim) and `Step.solved?: true`; `RevealState.dimmed: number[]` and `RevealState.solved: boolean` (defaults `[]`/`false`, filled by `revealState`); `solveBlock(p: Problem): Step[]` in `blockHints.ts`; `solve(p)` calls it when `p.form` is set.
- Consumes: `isTapForm` (Task 1), `answerOf`, `digitsOf`, `resultOf`.

- [ ] **Step 1: Write failing tests:** for every form, op and stage over seeded problems from `makeBlockProblem`: (a) `blocks-number`: two hints that each describe one group only ("2 tens and 3 ones", the first group, then what comes next: the second group added, or taken away), then a `passOnly` step whose `ghosts` spell `answerOf(p)`; no hint step text contains `=`, "altogether", "in all", "left", "makes" or "equals"; (b) tap forms: exactly one non-`passOnly` step with `dim` set to a value in `choices` that is not `resultOf(p)`, then a `passOnly` step with `solved: true` and no ghosts; `hintLimit(solve(p))` is 1; (c) `revealState` merges `dim` into `dimmed` and `solved`; (d) existing `solve` output for non-form problems is unchanged (existing tests stay green).
- [ ] **Step 2: Run** `npx vitest run src/core/operations src/core/solver.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** as above. Describe a group as `${tens} tens and ${ones} ones` with singular "ten"/"one" for 1 and omit a zero part ("3 tens", "5 ones").
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit` — expect PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: hints for block problems"`.

### Task 5: Block drawing and the block problem view

**Files:**
- Modify: `src/ui/pictureView.ts` (export a small drawing helper), `src/ui/problemView.ts` (extend `ProblemViewModel`), `src/styles.css`
- Create: `src/ui/blockProblemView.ts`
- Test: `src/ui/blockProblemView.test.ts`

**Interfaces:**
- Produces (`pictureView.ts`): `renderBlocks(n: number): HTMLElement`, the canonical picture of `n` (0..99) as rods and unit squares using the existing `.block`, `.rod`, `.square` classes and `shapeFor`.
- Produces (`problemView.ts`): optional fields on `ProblemViewModel`: `wrongChoices?: number[]` (picked and wrong), `dimmed?: number[]`, `solved?: boolean`.
- Produces (`blockProblemView.ts`): `renderBlockProblem(container: HTMLElement, vm: ProblemViewModel): void` draws the question only (no answer choices for number-blocks beyond the sentence), and `renderChoices(host: HTMLElement, vm: ProblemViewModel): void` fills the choices row. DOM contract for tests and app: question root `.problem.block-problem` with `data-form`, `data-a`, `data-b`; `blocks-*` forms draw two dashed groups (`.block-group`) with `.op[data-role="op"]` (`+` or `−`, U+2212) between; `blocks-number` ends with `=` and answer boxes `data-role="answer"` (same `.cell`, faded, correct, focused classes as `blankProblemView.ts`); `number-blocks` draws `a op b = ?` as text; choices are `button.choice[data-role="choice"][data-value]` with `aria-label` like "3 tens and 8 ones", classes `wrong` (picked wrong) and `dim` (hinted) with `disabled` set on both, and `correct` on the right one when `phase` is `correct` or `solved`.
- Consumes: `Problem.form`, `Problem.choices`, `isTapForm` (Task 1), `maxAnswerLength` from `levels.ts` for the box count of `blocks-number`.

- [ ] **Step 1: Write failing tests** (jsdom): per form the DOM contract above (group count 2 or 0, choice count 3 or 0, block counts per group equal the operand's tens and ones, choice value order equals `problem.choices`); a `wrongChoices`/`dimmed` value is disabled with its class; `solved` marks only the correct choice `correct`; `renderBlocks(0)` returns an empty-but-valid element, `renderBlocks(99)` has 9 rods and 9 squares.
- [ ] **Step 2: Run** `npx vitest run src/ui/blockProblemView.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** the helper, the view and CSS. Set a `--unit` on `.block-problem` and the choices row, sized so two groups fit across the stage and three choices fit across the controls at 810pt portrait and in landscape (start from the mockup `.superpowers/brainstorm/292571-1795401817/content/block-problems.html`: unit about 9px at that mockup's width); keep the dashed circle style of `.group` in `styles.css`. Choices are large tap targets (at least 96px tall) with the existing key look (`--key`, `--key-shadow`); `.dim` and `.wrong` are faded like `.answer-row.faded`.
- [ ] **Step 4: Run** `npx vitest run src/ui && npx tsc --noEmit` — expect PASS.
- [ ] **Step 5: Commit** `git commit -am "feat: block problem view and choices"`.

### Task 6: Wire block problems into the app

**Files:**
- Modify: `src/ui/app.ts`, `src/styles.css`, `src/main.ts` if `AppDeps` is constructed there
- Test: `src/ui/app.test.ts`

**Interfaces:**
- Produces: `AppDeps.blockShare?: number` (passed to `nextProblem`, default `BLOCK_SHARE`); app state `wrongChoices: number[]` reset in `showNext`; `handleChoice(value: number)`.
- Consumes: Tasks 1-5.

- [ ] **Step 1: Write failing tests** (pattern: existing blank-shape tests in `app.test.ts`, with `shapeShare: 0` and `blockShare: 1`): (a) a typed `blocks-number` problem draws `.block-group`s and the pad, and typing the right number advances like any problem; (b) a tap form shows three `[data-role="choice"]` and hides the pad (`.pad` `hidden`); (c) tapping the right choice is a right answer: total +1 on a clean first try, ladder `blocks` updated, next problem after `ADVANCE_MS`; (d) tapping a wrong choice marks it `wrong`/disabled, shows "Not quite — try again", a second tap on it does nothing, then the right choice still counts (not clean); (e) Hint dims exactly one wrong choice, disables Hint ("That's every hint!"), and never the right one; Pass shows the right choice `correct`, scores once as passed, and shows "Next →"; (f) digit keys and Enter do nothing on a tap form, and a pointer tap on a choice does nothing on a typed form; (g) choices are ignored once the problem is `correct`, `passing` or `passed`.
- [ ] **Step 2: Run** `npx vitest run src/ui/app.test.ts` — expect FAIL.
- [ ] **Step 3: Implement.** In `render()` choose `renderBlockProblem` when `problem.form`, and fill a `choicesHost` (new stable child of `controlsEl` beside the pad, shown only for tap forms; hide the pad for them). Split `submit()` so the right and wrong branches are shared with `handleChoice` (a function taking whether she was right and the element to shake). Route `[data-role="choice"]` in `onPointerDown`. Pass the new view-model fields from `reveal` and `wrongChoices`. In `handleKey` return early for tap forms. Pass `blockShare` into `nextProblem`. Keep Hint/Pass in `actions` unchanged.
- [ ] **Step 4: Run** `npx vitest run && npx tsc --noEmit && npm run build` — expect PASS and a clean build.
- [ ] **Step 5: Commit** `git commit -am "feat: block problems in the app"`.

### Task 7: Layout check, notes, final verification

**Files:**
- Modify: `.context/playwright/shots.mjs`, `.context/running.md`, `.context/wip.md`, `.context/decisions.md`
- Fixtures: v11 progress in the Playwright fixtures (update the storage key and add `blocks`).

**Interfaces:**
- Consumes: the app's `data-role="choice"` / `.block-problem` DOM (Task 5), `blockShare` via the same hook the shapes flow uses (`shapeShare=1` style query parameter; add `?blockShare=1` handling next to it in `src/main.ts` for the dev build only).

- [ ] **Step 1: Add a block flow** to `shots.mjs`, run with `BLOCKS_ONLY=1` (as `SHAPES_ONLY=1`): for ip15, ipad102-p, ipad102-p-tab, ipad102-l-tab, 6 seeds × 3 stages × 3 forms × op `+` and `−`, set the saved block stage, screenshot, and fail on any overlap or clipping: question groups inside the stage, the three choices inside the controls and side by side (equal top), no choice under the actions row, no horizontal scroll; also rotate once with choices showing and recheck; also tap the right choice and a wrong choice once and screenshot each state. Subtraction fixtures need both ops unlocked (see the shapes flow).
- [ ] **Step 2: Run** `BLOCKS_ONLY=1 node .context/playwright/shots.mjs` (about 15 min) — expect exit 0. Fix layout failures in `styles.css` until it passes; the accepted se-tab `cell 31<38` is not part of this flow. Then run the existing `SHAPES_ONLY=1` flow once to confirm shapes are unchanged.
- [ ] **Step 3: Run** `npx vitest run && npx tsc --noEmit && npm run build` — expect all PASS.
- [ ] **Step 4: Update notes:** `running.md` (the `BLOCKS_ONLY` flow, runtime), `wip.md` (block problems built, what to check on her iPad: three choices fit and are easy to tap, hint dims one wrong picture and never the right one, a wrong tap is not punished beyond not-clean, her arithmetic levels unchanged, v10 → v11 keeps her progress), `decisions.md` (a tap is the answer, exactly one dim hint, shares 1/3 then 1/4 of the rest).
- [ ] **Step 5: Commit** `git add -A src .context docs && git commit -m "test: layout check for block problems; notes"`.

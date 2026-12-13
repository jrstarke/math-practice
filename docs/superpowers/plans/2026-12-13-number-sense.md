# Number Sense (skip-counting and place value) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** About 1 in 6 problems is a skip-counting or place-value question (styles A, B, D, E), each kind on its own 3-stage ladder, scored apart from arithmetic.

**Architecture:** An optional `sense` field on `Problem` (like `shape` and `form`) marks a number-sense problem; it carries its own answer, so `answerOf` stays the one correctness check. A new pure module `src/core/sense.ts` builds problems and decides the fade; `nextProblem` draws a sense problem first (before the operation); `recordResult` routes the result to `Progress.numbers` (progress v12). Style D reuses the block problems' tap input with number buttons; A, B and E reuse the typed input.

**Tech Stack:** TypeScript, vitest (jsdom), Playwright layout check (`.context/playwright/shots.mjs`), no new dependencies.

**Spec:** `docs/superpowers/specs/2026-12-13-number-sense-design.md`. Follows the pattern of `src/core/shapes.ts`, `src/core/blocks.ts`, `src/core/blockTables.ts`, `src/core/operations/blockHints.ts`, `src/ui/blockProblemView.ts` (read these first), and `docs/superpowers/plans/2026-11-23-block-problems.md` for how that pattern was built.

## Global Constraints

- Kinds `'skip' | 'place'`; styles `'next'` (A, blank is the 5th slot), `'gap'` (B, blank is slot 2, 3 or 4), `'worth'` (D, tap), `'blocks'` (E, typed). `SENSE_MAX_STAGE = 3`.
- A sense problem is `{ op: '+', a: 0, b: 0, level: 0, sense }`; `op` is a placeholder and no code may read it for a sense problem (every site that does is routed first on `p.sense`).
- Skip stages: 1 = `next` only, up, step 5 or 10, start a multiple of the step, all five numbers 0..100. 2 = `next`/`gap` equally, up, step 2/5/10, any start, 0..100. 3 = `next`/`gap` equally; half "down" (step 2/5/10, any start, never below 0, 0..100) and half "tens" (step 10 or 100, up or down, any integer start, 0..1000). Every row has five slots, one blank, the answer unique and never negative.
- Place stages: 1 = style `blocks`, n in 10..99 (about 1 in 5 a multiple of ten). 2 = style `worth`, n in 11..99 with no zero digit, tens or ones asked equally. 3 = style `worth`, n in 100..999 (a 0 in the tens or ones place in about half), hundreds/tens/ones asked equally (asking about a 0 has answer 0).
- D's three choices: distinct, include the right worth, no zero unless the right worth is 0, in uniformly random order; wrong ones come from the digit at other places and the other digits' values and plain faces (see Task 3).
- `NUMBER_SHARE = 1/6` of all problems, split evenly between the kinds; drawn before the operation; none while any welcome is pending (`p.welcome !== null && p.welcome.left > 0`); `numberShare = 0` leaves today's behaviour unchanged (no rng draw). A mastered ladder (stage 3, full window of 5, mean >= 0.8) is drawn a quarter as often (`SENSE_MASTERED_FACTOR = 0.25`).
- Stage mix as for shapes (`pickLevel(state, rng, SENSE_MAX_STAGE)`); no cap from the arithmetic level.
- A sense result scores only `progress.numbers[kind]` (only when `sense.stage === numbers[kind].level`); never moves an arithmetic level, never unlocks, never changes `welcome`. Streak, total, day, Robo, world as today.
- Hints stop short: only Pass shows the answer. D has a text hint then exactly one dim; no dim after a wrong tap (a dim already shown stays).
- Progress v12, key `math-practice-progress-v12`; the v11 key is read once and never written; every existing field is kept.
- Her iPad is the target (810pt portrait, plus landscape); a five-slot row with four-digit numbers must fit; no overlaps.
- All existing tests, `tsc --noEmit` and the existing Playwright flows stay green.

## Review Focus

- A skip row is never negative, never past its limit, always arithmetic and has exactly one blank, at every stage over many seeds (Task 2).
- D's three choices are valid for every number 11..999 and every place asked, including the 0-digit case and a digit equal in face and place value (Task 3).
- A sense answer never changes `welcome`, and no sense problem is drawn while a welcome is pending (Task 5).
- A v11 save keeps every field; a v12 save with an invalid ladder (level 4) falls back rather than crashing (Task 4).
- On a D problem the pad is hidden and keys do nothing; on skip and E the pad shows and a tap does nothing; taps after the answer is right or passed do nothing (Task 8).
- Rotating with a four-digit skip row and with D's three number buttons on screen keeps everything inside the screen (Task 9).

---

### Task 1: Sense types, answer, validation, tap helper

**Files:**
- Modify: `src/core/types.ts`, `src/core/adaptive.ts`, `src/core/arith.ts`, `src/core/levels.ts`, `src/core/blockTables.ts`
- Create: `src/core/sense.ts` (this task adds only `senseMatches` and `SENSE_TARGET_MS`)
- Test: `src/core/sense.test.ts`, `src/core/levels.test.ts` (add cases)

**Interfaces:**
- Produces (`types.ts`): `SenseKind = 'skip' | 'place'`; `SenseStyle = 'next' | 'gap' | 'worth' | 'blocks'`; `DigitPlace = 'hundreds' | 'tens' | 'ones'`; `interface Sense { kind: SenseKind; style: SenseStyle; stage: number; answer: number; row?: (number | null)[]; step?: number; dir?: 1 | -1; n?: number; place?: DigitPlace }` (`row`, `step`, `dir` for skip; `n` for place; `place` for `worth`); on `Problem`: `sense?: Sense` (D's three numbers go in the existing `choices`).
- Produces (`adaptive.ts`): `SENSE_MAX_STAGE = 3`.
- Produces (`arith.ts`): `answerOf` returns `p.sense.answer` first when `p.sense` is set.
- Produces (`sense.ts`): `SENSE_TARGET_MS: Record<SenseStyle, number>` = `{ next: 8000, gap: 9000, worth: 6000, blocks: 8000 }`; `senseMatches(p: Problem): boolean` (the validator below). `sense.ts` imports only types and `arith`, never `levels` or `session`.
- Produces (`blockTables.ts`): `isTapProblem(p: Problem): boolean` = `isTapForm(p.form) || p.sense?.style === 'worth'`.
- Produces (`levels.ts`): `matchesLevel` returns `senseMatches(p)` first when `p.sense`; `targetMs` returns `SENSE_TARGET_MS[p.sense.style]` first; `maxAnswerLength` returns `answerColumns(p)` first for a sense problem.

- [ ] **Step 1: Write failing tests.** In `sense.test.ts`, hand-built problems: a valid skip `next` (row `[10,15,20,25,null]`, step 5, dir 1, answer 30, stage 1) passes `senseMatches`; fails when the row has two blanks, when a non-blank breaks the progression, when `answer` is not the blank's term, when a term is negative or > its limit (limit 100 at stages 1-2 and, at stage 3, when `step` is 2 or 5; limit 1000 at stage 3 when `step` is 10 or 100), when `gap` has its blank at index 0 or 4, when `next` has it elsewhere; a valid place `blocks` (n 47, answer 47, no choices) and `worth` (n 49, place `'tens'`, answer 40, choices `[4,40,90]`) pass; `worth` fails with 2 choices, duplicates, answer not in choices, or a choice 0 when answer isn't 0. In `levels.test.ts`: `matchesLevel`, `targetMs` (`worth` is 6000), `maxAnswerLength` (answer 100 gives 3) and `answerOf` (`=== sense.answer`) work on a sense problem, and `isTapProblem` is true for `worth` and for `blocks-blocks`, false for `next` and for a plain problem.
- [ ] **Step 2: Run** `npx vitest run src/core/sense.test.ts src/core/levels.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** the interfaces above. `senseMatches` also requires `p.op === '+'`, `a === 0`, `b === 0`, `level === 0`, `p.shape`, `p.form` and `p.c` undefined, `sense.stage` an integer 1..3, and the style allowed at that stage and kind (skip stage 1 only `next`; place stage 1 only `blocks`; place stages 2-3 only `worth`), n within the stage's range, and `choices` present exactly for `worth`.
- [ ] **Step 4: Run** the same command plus `npx tsc --noEmit` — expect PASS.
- [ ] **Step 5: Commit** (first create the branch: `git switch -c feat/number-sense`): `git add src/core docs/superpowers && git commit -m "feat: number-sense problem type, answer and validation"`.

### Task 2: Skip-counting generator

**Files:**
- Modify: `src/core/sense.ts`
- Test: `src/core/sense.test.ts`

**Interfaces:**
- Consumes: `Sense`, `Problem` (Task 1), `Rng` (`rng.ts`).
- Produces: `makeSkipProblem(stage: number, rng: Rng): Problem` (throws on a stage outside 1..3). Fixed rng draw order: (1) stage 3 only: the variant (`down` or `tens`, 50/50); (2) the step from the stage/variant's set; (3) the direction (stage 3 `tens` only, 50/50; otherwise implied); (4) the start, uniform over the starts that keep all five terms in range (stage 1: multiples of the step); (5) the style (stage 1 always `next`; else `next`/`gap` 50/50); (6) `gap` only: the blank index uniform in {1,2,3}.

- [ ] **Step 1: Write failing tests** (seeded rng as in `shapes.test.ts`; 400 seeds per stage): every problem passes `senseMatches` and `matchesLevel`; the non-null terms are an arithmetic progression with `|difference| === sense.step` and the sign of `dir`; `answer` equals the blank's term; stage 1 only has `next`, step in {5,10}, `row[0] % step === 0`; stage 2 has `next` and `gap`, steps {2,5,10} all seen, all `dir` 1, max term <= 100; stage 3 sees all of: dir -1 with step 2/5/10 and max <= 100, and `tens` with step 10 and with step 100, in both directions, with a term > 100 somewhere; no term is negative; `gap` blanks are at 1, 2 and 3 all seen; `makeSkipProblem(4, rng)` throws.
- [ ] **Step 2: Run** `npx vitest run src/core/sense.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** `makeSkipProblem` in `sense.ts`. The problem is `{ op: '+', a: 0, b: 0, level: 0, sense: { kind: 'skip', style, stage, answer, row, step, dir } }`.
- [ ] **Step 4: Run** the test file and `npx tsc --noEmit` — expect PASS.
- [ ] **Step 5: Commit** `git add src/core && git commit -m "feat: skip-counting problem generator"`.

### Task 3: Place-value generator and D's choices

**Files:**
- Modify: `src/core/sense.ts`
- Test: `src/core/sense.test.ts`

**Interfaces:**
- Consumes: Task 1 types.
- Produces: `worthChoices(n: number, place: DigitPlace, rng: Rng): number[]` and `makePlaceProblem(stage: number, rng: Rng): Problem` (throws outside 1..3). `worthChoices`: right = digit x place value; the wrong pool = the asked digit at the other place values allowed by n's length (1, 10, and 100 for three digits) plus, for each other non-zero digit e, `e` and `e x its place value`, minus the right worth and 0, deduplicated (for an asked 0 the pool is only the other digits' values and faces); if that leaves fewer than two values (a repeated digit, as in 11 or 22), the asked digit at the hundreds place (`d x 100`) is added; two distinct wrong values are drawn from the pool, the three are shuffled uniformly (Fisher-Yates). `makePlaceProblem` draw order: stage 1: one draw for "multiple of ten?" (< 0.2) then one for n; stage 2: n (both digits non-zero), the place (tens or ones, 50/50), then `worthChoices`; stage 3: whether a zero is wanted (50/50), n (satisfying it), the place (uniform over the three), then `worthChoices`. A `worth` problem is `sense: { kind: 'place', style: 'worth', stage, answer, n, place }` with `choices`; a `blocks` one has `style: 'blocks'`, `answer: n`, `n`, no choices.

- [ ] **Step 1: Write failing tests:** exhaustively, for every n in 11..99 with no zero digit and place tens/ones, and every n in 100..999 and every place, over 20 seeds each: `worthChoices` returns 3 distinct values, includes the right worth, none is 0 unless the right worth is 0, all <= 999, and the pool never runs short (never throws); worked cases (n 49 asking the tens: right 40; over 50 seeds both 4 and 9 or 90 turn up among the wrong values, and 400 never does for a two-digit n whose digits differ; for 11 tens the choices are exactly {1, 10, 100}); n 305 place tens (the zero) has right 0 and wrong values from {3, 300, 5}; position of the right value is roughly uniform over 3 slots across 600 seeds (each slot 25%-42%). `makePlaceProblem`: stage 1 only `blocks`, n in 10..99, between 10% and 30% multiples of ten over 500 seeds, no `choices`; stage 2 only `worth`, both digits non-zero, tens and ones both asked; stage 3 `worth`, n in 100..999, a zero digit in about half (35%-65%), all three places asked, a problem asking about a 0 has `answer === 0`; all pass `senseMatches`.
- [ ] **Step 2: Run** `npx vitest run src/core/sense.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** both functions in `sense.ts`.
- [ ] **Step 4: Run** the test file and `npx tsc --noEmit` — expect PASS.
- [ ] **Step 5: Commit** `git add src/core && git commit -m "feat: place-value problem generator and worth choices"`.

### Task 4: Progress v12 and storage migration

**Files:**
- Modify: `src/core/progress.ts`, `src/storage.ts`, `src/ui/debugPanel.ts`, and every test fixture or source literal with `version: 11` (`npx tsc --noEmit` lists them)
- Test: `src/storage.test.ts`, `src/ui/debugPanel.test.ts`

**Interfaces:**
- Consumes: `OpState`, `initialOpState`, `SENSE_MAX_STAGE`, `SenseKind`.
- Produces (`progress.ts`): `Progress.version: 12`; `Progress.numbers: Record<SenseKind, OpState>`; `defaultProgress()` has `numbers: { skip: initialOpState(), place: initialOpState() }`.
- Produces (`storage.ts`): `STORAGE_KEY = 'math-practice-progress-v12'`; `V11_STORAGE_KEY = 'math-practice-progress-v11'`; `isValidProgress` accepts only version 12 with valid `numbers` (each `isValidOpState(x, SENSE_MAX_STAGE)`); `type ProgressV11` and `isValidProgressV11` (today's v11 rules); `upgradeV10` now returns `ProgressV11`; new `upgradeV11(p: ProgressV11): Progress` adds `numbers` fresh and `version: 12`. `load()` tries the v12 key, then the v11 key (`upgradeV11`), and every older chain gains `upgradeV11(...)` as its outermost step. `save` writes only the v12 key.
- Produces (`debugPanel.ts`): rows `['Skip-counting', text]` and `['Place value', text]` where text is `stage N` plus `, calibrating K left` while `calibrationLeft > 0` (e.g. `stage 1, calibrating 10 left`).

- [ ] **Step 1: Write failing tests:** a stored v11 save (built from `defaultProgress()` with `version: 11` and no `numbers`, plus non-default addition level, world items, blocks and shapes) loads as v12 with every old field deep-equal and `numbers` fresh; saving writes the v12 key and leaves the v11 key's raw text unchanged; a v12 save with `numbers.skip.level = 4` is rejected and (with a valid v11 key also present) loads from v11; a v10 save upgrades through both steps; storage that is null or throws still returns defaults. Panel test: default shows `stage 1, calibrating 10 left` for both rows; with `numbers.skip = { level: 3, window: [], calibrationLeft: 0 }` it shows `stage 3`.
- [ ] **Step 2: Run** `npx vitest run src/storage.test.ts src/ui/debugPanel.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** as above.
- [ ] **Step 4: Run** `npx vitest run` (whole suite) and `npx tsc --noEmit` — expect PASS.
- [ ] **Step 5: Commit** `git add -A src && git commit -m "feat: progress v12 with number-sense ladders"`.

### Task 5: Draw, score and fade (session)

**Files:**
- Modify: `src/core/session.ts`, `src/core/sense.ts`, `src/core/adaptive.ts` (constants if not already there)
- Test: `src/core/session.test.ts`, `src/core/sense.test.ts`

**Interfaces:**
- Consumes: `makeSkipProblem`, `makePlaceProblem` (Tasks 2-3), `Progress.numbers` (Task 4), `pickLevel`, `update`, `score`, `targetMs`.
- Produces (`sense.ts`): `NUMBER_SHARE = 1 / 6`; `SENSE_MASTERED_FACTOR = 0.25`; `senseMastered(s: OpState): boolean` (level 3, window length 5, mean >= 0.8); `senseShares(p: Progress, base: number): { skip: number; place: number }` (each `base / 2 * (mastered ? SENSE_MASTERED_FACTOR : 1)`).
- Produces (`session.ts`): `nextProblem(p, recent, rng, shapeShare = SHAPE_SHARE, blockShare = BLOCK_SHARE, numberShare = NUMBER_SHARE)`. Before `pickOp`: if `numberShare > 0` and no welcome is pending, one `rng()` draw `r`; `r < skip` makes a skip problem, `r < skip + place` a place problem, otherwise fall through to the existing code (a miss spends that draw; nothing else changes). The stage is `Math.min(pickLevel(p.numbers[kind], rng, SENSE_MAX_STAGE), SENSE_MAX_STAGE)`; repeats are retried (up to the existing `MAX_TRIES`) with `same`. `same` also compares a `senseKey(p: Problem): string` (exported from `sense.ts`; '' for non-sense; skip `skip:<style>:<row joined by ','> ` with the blank as `_`; place `place:<style>:<n>:<place ?? ''>`). `recordResult`: for a sense problem, `welcome` stays `p.welcome` untouched, and the result updates only `numbers[kind]` via `update(state, score({...a, targetMs: targetMs(problem)}), SENSE_MAX_STAGE)` when `problem.sense.stage === p.numbers[kind].level`; returns `levelChange: 0`, `unlocked: []`.

- [ ] **Step 1: Write failing tests:** with `numberShare = 1` over 200 seeds both kinds appear and every problem passes `matchesLevel`; with `numberShare = 0`, `nextProblem(p, [], seededRng, 1/3, 1/4, 0)` returns, for seed 1, the same first 30 problems as before this change (record them as an inline snapshot by running that call on `main` before writing any code, and paste it into the test), and draws from the rng exactly as often as before; a pending welcome (`welcome: { op: 'subtraction', left: 3 }`) gives no sense problem even at `numberShare = 1` and an answered sense problem leaves `welcome` deep-equal; `senseShares` halves a mastered kind to a quarter (`1/6` base: skip `1/12`, mastered place `1/48`) and `senseMastered` is false for level 2, an unfilled window, and mean 0.79; a clean sense answer at the ladder's level pushes 1 into `numbers[kind].window` and leaves `addition`, `subtraction`, `shapes`, `blocks`, `unlocked`, `streak` rules as for any clean answer (streak +1, total +1); a Pass and a wrong-with-hint score into its own ladder only and never change `addition.level`; an answer at a stage different from the ladder's level changes only `streak`/`total`; `same` tells the same row with a different blank index apart and equal rows equal; a mastered ladder is drawn roughly a quarter as often as an unmastered one over 4000 draws.
- [ ] **Step 2: Run** `npx vitest run src/core/session.test.ts src/core/sense.test.ts` — expect FAIL.
- [ ] **Step 3: Implement.** Also, in `src/ui/app.ts`, `showNext` passes `deps.numberShare ?? 0` as the sixth argument of `nextProblem` (a placeholder so no sense problem reaches the app before its view exists; Task 8 makes it `NUMBER_SHARE` and adds the dep). Run the whole suite afterwards: any existing test whose expectations depend on a seeded sequence and now draws a sense problem passes `0` as the sixth argument.
- [ ] **Step 4: Run** `npx vitest run` and `npx tsc --noEmit` — expect PASS.
- [ ] **Step 5: Commit** `git add src && git commit -m "feat: draw, score and fade number-sense problems"`.

### Task 6: Hints

**Files:**
- Create: `src/core/operations/senseHints.ts`
- Modify: `src/core/solver.ts`
- Test: `src/core/operations/senseHints.test.ts`

**Interfaces:**
- Consumes: `Step` (`operations/types.ts`), `digitsOf` (`arith.ts`), `Problem`.
- Produces: `solveSense(p: Problem, exclude: readonly number[] = []): Step[]`; `solve` in `solver.ts` returns `solveSense(p, exclude)` first when `p.sense`. Steps (all with `column: null, scratch: {}`):
  - skip `next`/`gap`: hint 1 `Each number is {step} more than the one before.` (`less` when `dir` is -1); hint 2 `The number before the blank is {prev}. What is {step} more than {prev}?` (`less`/`more` as above; `prev` is the row term left of the blank); then `The answer is {answer}.` with `passOnly: true`, `ghosts: digitsOf(answer).map((digit, column) => ({ column, digit }))`.
  - `blocks`: hint 1 `Count the rods: {t} {ten|tens}.`; hint 2 `Now the squares: {t} {ten|tens} and {o} {one|ones}.`; then `The answer is {n}.` passOnly with ghosts.
  - `worth`: hint 1 (text only, no `dim`) `The {d} is in the {tens|hundreds} place. What is one {ten|hundred} worth?`, for the ones place `The {d} is in the ones place. How many ones is that?`; hint 2 `It is not {w}.` with `dim: w` where `w` is the first entry of `choices` that is not the answer, present only when `exclude` is empty; then `The answer is {answer}.` with `passOnly: true, solved: true`.

- [ ] **Step 1: Write failing tests** with exact strings for: row `[10,15,20,25,null]` step 5 up (hint 2 `The number before the blank is 25. What is 5 more than 25?`), the same going down with row `[50,40,30,20,null]`, a `gap` row `[12,14,null,18,20]` (prev 14); `blocks` n 47 (`Count the rods: 4 tens.` / `Now the squares: 4 tens and 7 ones.`), n 31 (`1 one`), n 40 (`4 tens and 0 ones.`), n 10 (`1 ten.`); `worth` 49 tens, 49 ones, 305 hundreds. In every kind: the steps before the `passOnly` one have `ghosts: []` and no `solved`; the `passOnly` step is last; `worth` with a non-empty `exclude` has no step with `dim`; the dim value is never the answer and is one of `choices`; `hintLimit` counts 2 hints for skip/blocks and 2 for `worth` (1 after a wrong tap).
- [ ] **Step 2: Run** `npx vitest run src/core/operations/senseHints.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** and route in `solver.ts`.
- [ ] **Step 4: Run** the test file, `npx vitest run src/core`, `npx tsc --noEmit` — expect PASS.
- [ ] **Step 5: Commit** `git add src/core && git commit -m "feat: number-sense hints"`.

### Task 7: Views

**Files:**
- Create: `src/ui/senseProblemView.ts`, `src/ui/answerBoxes.ts`
- Modify: `src/ui/blockProblemView.ts` (use `answerBoxes`, `renderChoices` handles sense), `src/styles.css`
- Test: `src/ui/senseProblemView.test.ts`, `src/ui/blockProblemView.test.ts` (must stay green; add a number-button case)

**Interfaces:**
- Consumes: `ProblemViewModel` (`problemView.ts`), `renderBlocks(n)` (`pictureView.ts`), `maxAnswerLength`, `answerOf`.
- Produces (`answerBoxes.ts`): `answerBoxes(vm: ProblemViewModel): { wrap: HTMLElement }` — the existing `answer-wrap blank-wrap` element (ghost row + `data-role="answer"` row of `.cell`s with `--cols`, `faded`/`correct`/`focused` classes) lifted unchanged out of the `blocks-number` branch of `renderBlockProblem`, which now calls it (behaviour and existing tests unchanged).
- Produces (`senseProblemView.ts`): `renderSenseProblem(container: HTMLElement, vm: ProblemViewModel): void` rendering a `div.problem.sense-problem` with `data-kind`, `data-style`: skip → `div.sense-row` of five `.sense-slot` (a number `.sense-num`, or the `answerBoxes` wrap for the blank); `blocks` → a `.group.block-group` (dashed circle with `renderBlocks(n)`), the text `What number is this?`, `=` and the boxes (as `block-tail`); `worth` → `In` + `.sense-number` (one `span.digit[data-place]` per digit, the asked one with class `mark`) + `, what is the {d} worth?`.
- Produces: `renderChoices` for a sense problem draws `button.choice.number` buttons labelled with the number (`aria-label` = the number as a word-free string, e.g. `40`), `answer = answerOf(p)`, no `--span`; the block-picture path is unchanged.
- CSS: sizes follow the problem area (container query, as the block problems do); a five-slot row with four-digit numbers fits 100% of the stage width without wrapping; `.choice.number` is large (>= 64px tall, >= 28px font) and shares `.choice`'s `wrong`, `dim` and `correct` styles; `.mark` is a clear highlight that is not red or green.

- [ ] **Step 1: Write failing tests** (jsdom): skip `next` shows four numbers and one answer box row, `gap` shows the blank in the right slot, typed digits fill the boxes and ghosts show via the existing `ghosts` view-model field; `blocks` n 47 draws 4 rods and 7 squares (`.tens`/`.ones` parts inside `.block-group`) and boxes; `worth` 305 place tens has three `.digit` spans with exactly one `.mark` (the 0); `renderChoices` for `worth` gives three buttons with those values, `wrong` ones disabled with class `wrong`, dimmed ones `dim`, the right one `correct` once `phase === 'correct'`; the existing block tests still pass.
- [ ] **Step 2: Run** `npx vitest run src/ui/senseProblemView.test.ts src/ui/blockProblemView.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** the files and styles.
- [ ] **Step 4: Run** `npx vitest run src/ui` and `npx tsc --noEmit` — expect PASS.
- [ ] **Step 5: Commit** `git add src && git commit -m "feat: number-sense views"`.

### Task 8: Wire into the app

**Files:**
- Modify: `src/ui/app.ts`, `src/main.ts`, `src/ui/testUtil.ts`
- Test: `src/ui/app.test.ts`

**Interfaces:**
- Consumes: everything above; `isTapProblem`.
- Produces: `deps.numberShare?: number` passed as the sixth argument of `nextProblem` (`deps.numberShare ?? NUMBER_SHARE`, replacing Task 5's `?? 0`); in `handleChoice`, a wrong tap re-solves when no dim has been shown yet (`reveal.dimmed.length === 0`, not `hintsShown === 0`) with `steps = solve(problem, wrongChoices); reveal = revealState(steps, hintsShown)`, so text hint 1 stays on screen and the dim step is dropped; `render()` picks `renderSenseProblem` when `problem.sense`; every `isTapForm(problem.form)` in `app.ts` becomes `isTapProblem(problem)` (render, `showNext`'s `wasTapping`, `handleChoice`, `handleKey`); `main.ts`: `devShare` also accepts `'numberShare'` (dev-only, stripped from builds) and passes it; `testUtil.setup` defaults `numberShare: 0` the way it does for the other shares, so existing tests are untouched.

- [ ] **Step 1: Write failing tests** (`setup(seed, { numberShare: 1 }, fixture)`, searching seeds until the wanted style appears, as the block tests do): a typed skip answer right → `phase` correct, `progress.numbers.skip.window` is `[1]` (or `[0.6]` when slower than the target), arithmetic ladders unchanged; wrong typed answer → try again, still answering; skip and `blocks` show the pad and hide `.choices`; `worth` hides the pad, shows three number buttons, keys do nothing; a right tap → correct; a wrong tap disables that button and a later Hint shows only text (no dim) and the next hint is the pass-only; Hint before any tap: 1st hint text, 2nd dims one wrong button never the right one, 3rd shows nothing more (`hintLimit`); text hint, then a wrong tap, then Hint again: the text stays shown, nothing is dimmed and the Hint button says that is every hint; a tap on a typed problem does nothing; taps after correct or passed do nothing; Pass scores 0 on `numbers[kind]` only, shows ghosts (typed) or the right button (`worth`); a miss never lowers `addition.level`; Robo's celebration from a right answer keeps playing when the next problem switches pad and choices (same check as the block problems' existing test).
- [ ] **Step 2: Run** `npx vitest run src/ui/app.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** the wiring.
- [ ] **Step 4: Run** `npx vitest run` and `npm run build` — expect PASS and a clean build.
- [ ] **Step 5: Commit** `git add src && git commit -m "feat: wire number-sense problems into the app"`.

### Task 9: Layout check and notes

**Files:**
- Modify: `.context/playwright/shots.mjs`, `.context/running.md`, `.context/wip.md`, `.context/decisions.md`

**Interfaces:**
- Consumes: the dev server with `?numberShare=<0..1>` (Task 8).
- Produces: `withShare` also appends `numberShare=0` to every existing flow; a new numbers flow (last in the script; `NUMBERS_ONLY=1` runs just it; skipped by `WORLD_ONLY`, `SHAPES_ONLY`, `BLOCKS_ONLY`, `ROBO_ONLY`) on ipad102-p, ipad102-p-tab, ipad102-l-tab and ip15 with `?numberShare=1&shapeShare=0&blockShare=0`, fixtures of progress v12 with `numbers.<kind>.level` = 1, 2, 3 in turn (calibrating), seeds opened until each style of each stage has `NUMBER_SEEDS` (default 6) problems.

- [ ] **Step 1: Add the flow.** Per stage x style x seed: fresh, hint 1, rotated and back (with a D problem's choices showing), hint 2, Pass. Each state runs `measure()` (cells/keys checks skip what a tap form hides) plus `senseCheck`: skip row's five slots inside `.problem-area`, in one line, not overlapping, digits >= 20px, blank boxes >= 38px and inside the row; `blocks` picture and boxes inside the stage; D's number inside the stage with exactly one `.mark`, three buttons with equal tops, side by side, inside the controls, below Hint/Pass, >= 64px tall, pad hidden. Also assert a wrong tap turns that button red-bordered and disabled and the right tap turns green. Screenshots `out/numbers-<view>-s<stage>-<style>-<state>.png`; the line prints which styles were seen per stage and FAILs if one was never drawn.
- [ ] **Step 2: Run** `npx vitest run`, then start the dev server and run `NUMBERS_ONLY=1 node shots.mjs` from `/tmp/claude-1000/pw` as `.context/running.md` item 1-3 describe, in the background (allow 15+ minutes), then one default run of the other flows with `SEEDS=3 VIEWS` limited to ipad102-p to confirm `numberShare=0` changed nothing — expect exit 0 (the only accepted failure is the known se-tab `cell 31<38`).
- [ ] **Step 3: Fix any layout failures** in `styles.css`/the views (rerun the flow until green).
- [ ] **Step 4: Update the notes:** `running.md` gains item 11 (the numbers flow, `?numberShare`, `NUMBERS_ONLY`, runtime), `wip.md` RESUME HERE (built on `feat/number-sense`, local, not pushed; what to check on her iPad: (1) a five-slot row reads clearly; (2) D's three number buttons are easy to tap; (3) hints stop short; (4) her arithmetic levels unchanged; (5) the update keeps her progress v11 to v12; (6) the panel shows the two new ladders), `decisions.md` records the fade and the placeholder `op`.
- [ ] **Step 5: Commit** `git add .context && git commit -m "test: layout check for number sense; notes"`.

# Coins Level 4 ("your purse") Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add coins level 4: a build-an-amount puzzle where the tray is a purse with a limited number of each coin ("you can only use what you have").

**Architecture:** Level 4 is a fourth stage of the existing `progress.money` ladder, not a new kind. A level-4 build `Money` carries a `purse` (counts per coin). A new pure module `src/core/purse.ts` answers "can this table still reach the target?", "what is one fewest-coins way?" and "which coin should she try?" for hints and Pass. The tray shows stack counts derived from `purse − table`, so nothing new is stored in the app state (`table: number[]` stays the only state). Levels 1-3 keep the greedy way and their rng draws.

**Tech Stack:** TypeScript, Vite, Vitest (jsdom UI tests), Playwright layout check `.context/playwright/money-shots.mjs`.

**Spec:** `docs/superpowers/specs/2026-12-23-coins-level-4-design.md` (approved 2026-12-24). Parent: `docs/superpowers/specs/2026-12-22-coins-design.md`.

Work on a new branch `feat/coins-level-4` cut from local `main` (c628c5d: it carries the hint-dismiss change, which is committed but not pushed). Baseline: `npx vitest run` passes (1232 tests, 55 files). Create it first: `git switch -c feat/coins-level-4`.

## Global Constraints
- Coins: penny 1, nickel 5, dime 10, quarter 25. A purse is `Record<1 | 5 | 10 | 25, number>` (counts left to use).
- Level 4 build problem: amount 26-100¢, never a coin value; purse counts are non-negative integers, at most `MONEY_TABLE_MAX` (20) coins in all; generated with quarter 0-3, dime 0-4, nickel 0-3, penny 0-5.
- **The limit must bite:** the unlimited greedy way for the amount does NOT fit the purse, and at least one other way does.
- Level 4 count-a-pile is level 3's rules (piles of 4-7 coins, shuffled, total 26-100¢) with `level: 4`. No purse on count problems or on levels 1-3.
- The saved shape does not change: **no progress version bump** (the ladder level may now be 4). `MONEY_MAX_STAGE` becomes 4.
- Level 4 build target time: 25000 ms (`MONEY_PURSE_TARGET_MS`); level 1-3 build 15000, count 10000 as now.
- Hints (all levels): wrong Check says only "not quite"; a table change dismisses the hint; Hint after a change = too much / not enough / exactly; a second Hint with no change = a coin to try; then Pass-only. At level 4 the coin to try is only a coin still in the purse from which the target stays reachable. If none exists, hint 2 reads exactly: `These coins can't make it with what you have. Take one off.`
- Pass at level 4 fills the table with a fewest-coins way using only the purse (largest coin first); the bubble reads `One way: 25¢ + 10¢ + 1¢ = 36¢` style as at levels 1-3.
- A tray stack at 0 stays visible, is dimmed and does nothing when tapped. A table coin tap puts the coin back (the stack goes up).
- With levels 1-3 the rng is drawn exactly as before, so seeded tests are unchanged.

## Review Focus
1. A purse whose quarter stack is 0 while the unlimited best way wants quarters: she can still make the amount, Pass shows a way without quarters, hint 2 never names a quarter.
2. Tapping a stack at 0: nothing happens (no table change, no wrong answer, no error); a table coin tap raises the stack again.
3. A table that can no longer reach the target (under it, no coin left that fits): hint 1 says "Not enough yet.", hint 2 says take one off; Check on it is a plain "not quite".
4. Re-render or resize mid-build keeps her coins and the stack counts (counts are derived from the table, never stored).
5. A v13 save with `money.level` 4 loads; level 5 is rejected; the mastery share fade now happens at level 4, not 3; levels 1-3 are drawn exactly as before.

---

### Task 1: The purse search (pure functions)

**Files:**
- Create: `src/core/purse.ts`, `src/core/purse.test.ts`
- Modify: `src/core/types.ts` (add `Purse`)

**Interfaces:**
- Produces, in `types.ts`: `export type Purse = Record<1 | 5 | 10 | 25, number>;`
- Produces, in `purse.ts`:
  - `purseLeft(purse: Purse, table: readonly number[]): Purse`: the counts left after the table's coins are taken out (may go negative if the table holds a coin the purse lacks).
  - `canReach(purse: Purse, table: readonly number[], target: number): boolean`: true iff the table's coins come from the purse AND some set of coins still left adds to exactly `target − sum(table)` (zero counts as reachable; a table already over the target is false).
  - `purseWay(purse: Purse, target: number): number[] | null`: a fewest-coins set from the purse summing to `target`, largest coin first; ties go to more large coins; `null` if none.
  - `coinToTry(purse: Purse, table: readonly number[], target: number): number | null`: the largest coin still left whose value is ≤ what remains to make AND after which `canReach` is still true; `null` if none.
  - `greedyFits(purse: Purse, amount: number): boolean`: true iff the unlimited greedy way for `amount` (as many quarters as fit, then dimes, nickels, pennies) uses no more of any coin than the purse holds.

- [ ] **Step 1: Write the failing tests** in `src/core/purse.test.ts`. Two purses used throughout: `A = {25:0, 10:3, 5:1, 1:2}` and `B = {25:1, 10:1, 5:0, 1:3}`.
  - `purseLeft(A, [10, 10, 1])` → `{25:0, 10:1, 5:1, 1:1}`; `purseLeft(A, [25])` has `25: -1`.
  - `canReach`: `(A, [], 37)` true; `(A, [], 38)` false (most A makes is 37); `(A, [5, 5], 37)` false (one nickel only); `(A, [10,10,10], 37)` true; `(A, [10,10,10,5,1,1], 37)` true (exact); `(A, [10,10,10,10], 37)` false (a fourth dime isn't there); `(B, [25,1,1,1], 36)` false (needs 8 more, only a dime left); `(A, [10,10,10,10,10], 37)` false (over).
  - `purseWay`: `(A, 37)` → `[10,10,10,5,1,1]`; `(A, 38)` → `null`; `(B, 36)` → `[25,10,1]`; purse `{25:1,10:3,5:2,1:5}` with 40 → `[25,10,5]` (three coins beat five).
  - `coinToTry`: `(A, [], 37)` → 10 (no quarters; after a dime 27 is still reachable); `(A, [10,10,10], 37)` → 5; `(A, [5], 37)` → 10; `(B, [25,1,1,1], 36)` → `null` (stuck); `(B, [], 36)` → 25.
  - `greedyFits`: `(A, 37)` false (greedy wants a quarter); `({25:1,10:1,5:0,1:4}, 39)` true (25+10+four pennies); `(B, 36)` true (25+10+1).
  - Property: for 500 random purses (use `mulberry32`) and every target 26-100, `purseWay` is non-null iff `canReach(purse, [], target)`, and a returned way uses no coin more often than the purse holds and sums to the target.
- [ ] **Step 2: Run to see it fail**
  Run: `npx vitest run src/core/purse.test.ts`
  Expected: FAIL (module `./purse` not found).
- [ ] **Step 3: Implement `src/core/purse.ts`** with the five signatures above. Approach: the search is a triple loop over how many quarters, dimes and nickels to use (pennies fill the remainder if enough are left); with at most 20 coins it is tiny, so no memoising.
- [ ] **Step 4: Run to see it pass**
  Run: `npx vitest run src/core/purse.test.ts`
  Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add src/core/purse.ts src/core/purse.test.ts src/core/types.ts
  git commit -m "purse: search for what a limited purse can make (level 4)

  Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
  ```

---

### Task 2: Level-4 problems, matching and the ladder

**Files:**
- Modify: `src/core/types.ts`, `src/core/adaptive.ts`, `src/core/money.ts`, `src/core/levels.ts`
- Test: `src/core/money.test.ts`, `src/core/session.test.ts`, `src/storage.test.ts`

**Interfaces:**
- Consumes: Task 1's `Purse`, `canReach`, `purseWay`, `greedyFits`.
- Produces:
  - `Money.level: 1 | 2 | 3 | 4` and `Money.purse?: Purse` in `types.ts`.
  - `MONEY_MAX_STAGE = 4` in `adaptive.ts`.
  - In `money.ts`: `coinsFor(4)` = `[1,5,10,25]`; `rangeFor(4)` = `[26, 100]`; `PILE_LENGTH[4] = [4, 7]`; `makeMoneyProblem('build', 4, rng)` returns a problem with `money.purse` (rules in Global Constraints); `makeMoneyProblem('count', 4, rng)` is level 3's draw with `level: 4`; `moneyMatches` knows level 4 (and rejects a purse anywhere else); `moneyKey` appends the purse (`:25=1,10=3,5=0,1=2`) when there is one; `MONEY_PURSE_TARGET_MS = 25000`; `passCoins(m: Money): number[]` (the purse way if there is a purse, else `greedyCoins(m.answer, m.level)`).
  - `levels.ts` `targetMs` returns `MONEY_PURSE_TARGET_MS` for a level-4 build problem.

- [ ] **Step 1: Write the failing tests.**
  - `money.test.ts`: `rangeFor(4)` equals `[26, 100]`; `coinsFor(4)` has four coins. Extend the count-problem loop's `LEVELS` to include 4 (same rules as 3, `level` field 4). A new loop: 1000 seeds of `makeMoneyProblem('build', 4, mulberry32(seed))` where every one satisfies `moneyMatches`, has a purse with non-negative integer counts, total coins ≤ 20, amount 26-100 and not a coin, `canReach(purse, [], amount)` true and `greedyFits(purse, amount)` false, and `purseWay` non-null; fewer than 10 of the 1000 equal the fallback (`purse {25:0,10:3,5:1,1:2}`, answer 37). `moneyMatches` rejects (each its own assertion): a level-4 build with no purse; with an unreachable amount (`{25:0,10:1,5:0,1:0}`, 40); with a purse where greedy fits (`{25:3,10:0,5:0,1:0}`, 75); with 21 coins; a purse on a level-3 build; a purse on a level-4 count. `moneyKey` differs for two level-4 problems with the same amount and different purses and is unchanged for levels 1-3. `passCoins` returns `purseWay` for a purse problem and `greedyCoins` for a level-3 one. `moneyMastered` now needs level 4 (change the existing mastered fixture to level 4 and add that level 3 with a clean window is not mastered).
  - `levels` (in the same file or `levels.test.ts` if one exists): `targetMs` of a level-4 build is 25000, of a level-3 build 15000.
  - `session.test.ts`: `recordResult` on a level-3 money problem with the ladder at level 3 and window `[1,1,1,1]` raises `progress.money.level` to 4; at level 4 a mastered window leaves it at 4. A level-4 problem scored while the ladder is at level 3 changes nothing (existing "scored only at ladder level" rule).
  - `storage.test.ts`: a v13 save with `money: {level: 4, ...}` loads unchanged; `level: 5` falls back (rejected like other invalid ladders).
- [ ] **Step 2: Run to see them fail**
  Run: `npx vitest run src/core/money.test.ts src/core/session.test.ts src/storage.test.ts`
  Expected: FAIL (level 4 unknown; `MONEY_MAX_STAGE` is 3).
- [ ] **Step 3: Implement.** Raise `MONEY_MAX_STAGE` and the types. In `makeMoneyProblem` build branch for level 4 call a new `makePurseProblem(rng): Problem`: up to 100 tries of (draw purse counts in the fixed order quarter, dime, nickel, penny with `randInt`; then draw how many of each to "use", 0..count, same order; amount = sum of what she'd use) accepting the first with amount in 26-100, not a coin value and `!greedyFits`; if none is accepted, the fallback purse and answer from the test. Count level 4 reuses level 3's code. Update `moneyMatches` per the rules (a level-4 build needs the purse, reachable and not greedy-fitting; everything else must have no purse). Use `MONEY_PURSE_TARGET_MS` in `levels.ts` `targetMs`.
- [ ] **Step 4: Run to see them pass, then the whole suite**
  Run: `npx vitest run src/core/money.test.ts src/core/session.test.ts src/storage.test.ts && npx vitest run`
  Expected: PASS; full suite green (fix any existing test that assumed 3 is the top money level and name it in the commit message).
- [ ] **Step 5: Commit**
  ```bash
  git add src
  git commit -m "money: level 4 problems (a purse), matching, ladder to stage 4

  Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
  ```

---

### Task 3: Hints and Pass use the purse

**Files:**
- Modify: `src/core/operations/moneyHints.ts`, `src/ui/app.ts`
- Test: `src/core/operations/moneyHints.test.ts`

**Interfaces:**
- Consumes: Task 1 `coinToTry`; Task 2 `passCoins`.
- Produces: `solveMoney` behaviour for a build problem with `money.purse` (unchanged without a purse); `app.ts` fills the table on Pass with `passCoins(problem.money!)` (both places that call `greedyCoins` today: the shown table while passing/passed, and the re-solve for the Pass step).

- [ ] **Step 1: Write the failing tests** in `moneyHints.test.ts` with a `purseBuild(answer, purse)` helper (level 4):
  - Purse A (`{25:0,10:3,5:1,1:2}`), answer 37: hint 2 on `[]` is `Try adding a dime (10¢).`; on `[10,10,10]` is `Try adding a nickel (5¢).`; hint 1 text is unchanged (`Not enough yet.` etc.).
  - Purse B (`{25:1,10:1,5:0,1:3}`), answer 36: on `[25,1,1,1]` hint 1 is `Not enough yet.` and hint 2 is exactly `These coins can't make it with what you have. Take one off.`
  - Over the target with a purse: hint 2 is still `Try taking off the biggest coin.`; exact: `Press Check when you are ready.`
  - Step 3 for A/37 is pass-only, solved, and reads `One way: 10¢ + 10¢ + 10¢ + 5¢ + 1¢ + 1¢ = 37¢`.
  - Property over 200 seeds of level-4 build problems and a few tables: the coin named in hint 2 is never one whose purse count is already used up on the table.
  - Levels 1-3 hints: the existing tests pass unchanged.
- [ ] **Step 2: Run to see them fail**
  Run: `npx vitest run src/core/operations/moneyHints.test.ts`
  Expected: FAIL (hint 2 names a quarter; the one-way uses greedy).
- [ ] **Step 3: Implement.** In `solveMoney`'s build branch, when `m.purse` is set: under the target use `coinToTry(m.purse, table, m.answer)` (the stuck message when `null`); the third step's way is `passCoins(m)`. Without a purse keep today's code. In `app.ts` swap both `greedyCoins(problem.money!.answer, problem.money!.level)` calls for `passCoins(problem.money!)`.
- [ ] **Step 4: Run to see them pass, then the whole suite**
  Run: `npx vitest run src/core/operations/moneyHints.test.ts && npx vitest run`
  Expected: PASS; full suite green; `npx tsc --noEmit` clean.
- [ ] **Step 5: Commit**
  ```bash
  git add src
  git commit -m "money: hints and Pass use only the coins in the purse

  Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
  ```

---

### Task 4: The purse on screen (tray stacks)

**Files:**
- Modify: `src/ui/moneyProblemView.ts`, `src/ui/app.ts`, `src/styles.css`
- Test: `src/ui/moneyProblemView.test.ts`, `src/ui/moneyApp.test.ts`

**Interfaces:**
- Consumes: Task 1 `purseLeft`; Task 2 level-4 problems.
- Produces: `renderTray(host: HTMLElement, level: number, left?: Purse): void`. With `left`, each tray coin button holds a child `<span class="stack" data-role="stack">×N</span>` (N = that coin's count, never below 0), its `aria-label` ends `, N left`, and at 0 it has class `empty` and `aria-disabled="true"`. Without `left` the tray is exactly as today (no stack element).

- [ ] **Step 1: Write the failing tests.**
  - `moneyProblemView.test.ts`: `renderTray(host, 4, {25:0,10:3,5:1,1:2})` gives four coins in order 1, 5, 10, 25 whose `[data-role="stack"]` texts are `×2`, `×1`, `×3`, `×0`; the quarter has class `empty` and `aria-disabled="true"`, the others do not; `renderTray(host, 3)` has no `[data-role="stack"]`.
  - `moneyApp.test.ts`: a helper `purseProblem()` that loops seeds with `calibrated(4)` and `moneyShare: 1` until `.money-problem[data-mode="build"][data-level="4"]` shows (as the existing `coin()` helper does); a `stackOf(s, v)` reader of the tray's stack number. Tests: tapping a tray coin lowers its stack by 1 and puts the coin on the table; tapping that table coin raises it again; tapping a coin's tray button until its stack is 0, then once more, leaves the table unchanged (no extra coin) and shows no wrong-answer feedback; the stacks always equal the purse minus the table after a hint and after a `resize` event; Pass at level 4 leaves a table whose coins fit the purse and sum to the target and the bubble starts `One way:`; after Pass, Next starts with an empty table and a fresh set of stacks; a level-4 table that cannot reach the target (build it by spending the coins on small ones; find one with a loop over seeds and clicks) gets `Not enough yet.` then, on a second press with no change, the take-one-off message; Check on an empty level-4 table is still ignored.
- [ ] **Step 2: Run to see them fail**
  Run: `npx vitest run src/ui/moneyProblemView.test.ts src/ui/moneyApp.test.ts`
  Expected: FAIL (no stack element; tray ignores counts).
- [ ] **Step 3: Implement.** `renderTray` builds the stack badge when `left` is given. In `app.ts` `render()` pass `purseLeft(purse, shownTable)` to `renderTray` for a problem with a purse (the table shown during Pass included); in `addCoin` return early when a purse is present and that coin's `purseLeft` count is ≤ 0. CSS: `.coin .stack` a small round badge at the coin's lower-right (absolute, inside the button so the 44px tap target is unchanged); `.coin.empty { opacity: 0.35 }`.
- [ ] **Step 4: Run to see them pass, then the whole suite**
  Run: `npx vitest run src/ui/moneyProblemView.test.ts src/ui/moneyApp.test.ts && npx vitest run && npx tsc --noEmit`
  Expected: PASS; suite green; type check clean.
- [ ] **Step 5: Commit**
  ```bash
  git add src
  git commit -m "money: the purse on screen (tray stack counts)

  Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
  ```

---

### Task 5: Layout check, build and notes

**Files:**
- Modify: `.context/playwright/money-shots.mjs`, `.context/decisions.md`, `.context/wip.md`, `.context/running.md`, `docs/superpowers/specs/2026-12-23-coins-level-4-design.md` (status)

**Interfaces:**
- Consumes: Tasks 1-4.

- [ ] **Step 1: Extend the layout script.** The `fixture(level)` already takes a level: loop `[1, 2, 3, 4]`. For a level-4 build problem, instead of 20 pennies, tap every tray coin until all stacks are empty (the 21st-tap step is skipped); the expected table count is the purse total, read from the stacks before tapping. Add checks for level 4: each tray coin still ≥ 44×44, its `.stack` badge lies inside its button, and a stack at 0 is `aria-disabled`. Keep every existing check for levels 1-3.
- [ ] **Step 2: Run the layout check**
  Run (dev server on `$PUBLISH_PORT`, see `.context/running.md`): `URL=http://localhost:5173 SEEDS=2 node .context/playwright/money-shots.mjs` and then `VIEWS='[["ip15",393,852]]' SEEDS=2 node .context/playwright/shots.mjs` (old flows with the coin share at 0).
  Expected: all six money views `ok` (exit 0); the old flows `ok`. Look at one level-4 screenshot per view type (phone, tab-bar phone, iPad); fix any badge crowding in `styles.css` and re-run.
- [ ] **Step 3: Build and full suite**
  Run: `npm run build && npx vitest run && npx tsc --noEmit`
  Expected: build succeeds; all tests pass; type check clean.
- [ ] **Step 4: Notes.** `decisions.md`: level 4 shipped as the purse; no version bump and the rollback caveat; level-4 build target 25000 ms and the purse ranges are my calls; `wip.md`: RESUME HERE (level 4 built on `feat/coins-level-4`, awaiting review/merge; owed: her iPad check of the purse); `running.md`: money-shots now covers level 4; set the level 4 design's status line to BUILT.
- [ ] **Step 5: Commit**
  ```bash
  git add .context docs
  git commit -m "money: level 4 layout check and notes

  Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>"
  ```

# Coins level 4: "your purse" (short design)

Status: BUILT on feat/coins-level-4 (2026-12-24); approved 2026-12-24. Extends `2026-12-22-coins-design.md` ("Future levels", level 4). Coins levels 1-3 are live.

## Intent
Level 4 is a puzzle step, not curriculum (BC Gr2 is coins to 100¢; Gr3's real content is dollars and bills, which is levels 5-7). It follows what she does for fun, finding different ways to make an amount, and makes it matter: **you can only use the coins you have.** It also adds planning to a ladder that so far only asks "can you add it up".

## What she sees
A build problem at level 4 shows a **purse**: the tray has the same four buttons as level 3 (penny, nickel, dime, quarter), each with a stack count.

```
Make 40¢                       table: 25¢ 10¢ 5¢
Your purse:  25¢ x1   10¢ x2   5¢ x0   1¢ x4
```
- Tapping a tray coin moves one from its stack onto the table. Tapping a coin on the table puts it back, so the count goes up again. A stack at 0 is dimmed and not tappable, but still shown (she sees what is missing).
- Everything else works as at level 3: hidden running total, Check, any way that adds up counts, Pass shows one way.
- Count-a-pile problems at level 4 are the same as level 3 (the purse only matters when building).

## Rules for a level-4 problem
- Amounts 26-100¢ and never a single coin's value (as level 3).
- The generator picks a purse, then draws the target from some of the purse's coins, so the target is always reachable. Purse counts: quarter 0-3, dime 0-4, nickel 0-3, penny 0-5; at most 20 coins in all (the table cap).
- **The limit must bite:** the unlimited best way (greedy: as many quarters, then dimes, ...) must NOT be available from the purse, and at least one other way must be. Otherwise level 4 is level 3 with a number next to the coins.
- There are no dead ends: taking a coin off gives it back, so she is never stuck for good.

## Hints (the new scheme, same as levels 1-3)
A change to the table dismisses the hint on screen. Hint after any change: too much / not enough / exactly (for the table as it is now). A second Hint with no change: a coin to try. Then Pass. At level 4:
- "A coin to try" only names a coin still in the purse, and only one from which the target can still be reached.
- If the table cannot reach the target with what is left in the purse, hint 2 says so ("These coins can't make it with what you have. Take one off.") instead of naming a coin.
- Pass fills the table with one way using only the purse (fewest coins), and the bubble says "One way: ..." as at levels 1-3.

## Approaches considered
- **A. Missing coins only** (tray lacks one or two coins). The design doc's original idea. Simple, but it is only a special case of the purse (a stack of 0), and it never makes her choose how many of a coin to use.
- **B. Count rule** ("exactly 4 coins"). More mathematical, needs a visible count (we chose a hidden total) and harder hints.
- **C. "Another way"** after a right answer. Matches how she played, but easy, and it reads as a bonus, not a level.
- **Chosen (user, 2026-12-23): the purse**: A, made like real life, "you can only make do with what you have".

## What changes in the code (so the builder knows the reach)
- `Money` gets `level` 1|2|3|4 and an optional `purse` (counts per coin); `MONEY_MAX_STAGE` becomes 4 (`adaptive.ts`); `moneyMastered` and the share fade then apply at level 4, not 3.
- `money.ts`: purse generation for level 4 with the rules above; a small search over the purse (4 coin types, at most 20 coins) that says whether a table can still reach the target and returns a fewest-coins way. This replaces `greedyCoins` for Pass and "coin to try" at level 4 only; levels 1-3 keep greedy.
- `moneyHints.ts`, `app.ts` (Pass fill), `moneyProblemView.ts` (tray with stack counts, dimmed at 0; the table's coin tap returns a coin), `styles.css`, `levels.ts` (target time for level 4 build).
- **No progress version bump:** the saved shape is unchanged (a ladder level, now up to 4). Cost: a rollback to the current build after she has reached level 4 would fail validation and fall back to her v12 save. Acceptable; say so in the release note.

## Goals / non-goals
- Goal: a puzzle step she wants to play, that never blocks her for good.
- Non-goals: dollars and bills, decimals, making change (levels 5+ and later topics, see the original design's "Future levels"); a "fewest coins" puzzle; a visible running total.
- Anti-goal: it must not feel like a trap. Dropping to a gentler level is the existing ladder's job (the usual one-level step down), and Pass always shows a way.

## Tests the plan must have (and Review Focus)
- Generator, many seeds: target reachable; unlimited greedy way not in the purse; at least one way exists; never a coin value; counts within ranges; total coins ≤ 20.
- Search: reachable / unreachable table cases; fewest-coins way uses only the purse; empty purse stack never offered.
- UI: tray stack counts go down on a tap and up on removing a table coin; stack 0 is not tappable; Pass uses only the purse; hint 2 never names a coin the purse lacks; stuck table gets the "take one off" message; Check still ignores an empty table.
- Review Focus: the 20-coin table cap with a purse; a purse with a stack of 0 for the coin the old greedy answer wants; level-4 saves load; mastery/share fade now at level 4.
- Layout: extend `money-shots.mjs` to level 4 on all six views (counts must not crowd the tray buttons at 44px).

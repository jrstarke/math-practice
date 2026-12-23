# Coins: build an amount, and count a pile — design

Status: APPROVED by the user 2026-12-22, with level 4 dropped from this build. Research and observations: `docs/research/2026-12-22-coins-and-money.md`.

## Intent and why
BC Grade 2 counts mixed coin groups to 100¢; Grade 3 totals coins and bills to $100 and makes the same amount in different ways. The user saw the child (Grade 2-3 level) do "make 27¢" in Duolingo, know the coins, enjoy it, and play with odd combinations. So the practice is **making amounts**, not recognising coins. The one small study found says mixed counting is the hard step.

## Goals
- A new money ladder that fits beside add/sub/mult/div, shapes, blocks and number sense.
- Main mode **build an amount**: "Make 37¢". She taps coins from a tray onto a table, taps one on the table to take it back, and presses **Check**. Right means the total equals the target, whatever coins she used.
- Light mode **count a pile**: a picture of coins, she types the total (the existing number pad).
- Behaves like her other problems: unlimited tries, Hint, Pass; only Pass shows an answer.

## Non-goals
- Making change, budgets, decimal notation beyond "$2.35" display (Grade 4+ later).
- Cash rounding puzzles (possible later extra).
- Real photos of coins; flat drawn coins are fine.
- Timers or penalties.

## Anti-goals
- A visible running total (the app would do the counting for her).
- Scolding odd combinations. A wrong total is only "not quite".
- Trial-and-error as the winning strategy (see hints).

## What she sees
```
        Make 37¢
 ┌──────────────────────┐
 │  table (her coins)   │   ← tap a coin here to take it back
 └──────────────────────┘
  tray: (1¢) (5¢) (10¢) (25¢)    ← tap to add one
        [ Check ]   Hint   Pass
```
Count-a-pile: a row of coins, "How much money?", the number pad. The pile starts sorted largest to smallest; from level 3 it is shuffled.

## Ladder
| Level | Coins | Amounts | New |
|---|---|---|---|
| 1 | penny, nickel, dime | 6¢-30¢ | easy start |
| 2 | + quarter | to 50¢ | quarter = awkward skip count |
| 3 | all four | to 100¢ | Grade 2 target; shuffled piles |
| 4 | all four, limited tray | to 100¢ | tray lacks some coins so only some routes work (the "different ways" idea as a puzzle) |
| 5 | + loonie, toonie | to $5, shown "$2.35" | Grade 3 start |
| 6 | + $5, $10, $20 bills | to $50 | |
| 7 | + $50, $100 bills | to $100 | |
| 8 | "fewest coins" | any | puzzle, not curriculum |

Release 1 (this build) is levels 1-3. Level 4 and 5-8 are future work, see "Future levels". Pennies are in levels 1-4; **from level 5, amounts are multiples of 5¢** (cash rounds to 5¢) (user decision). About 1 problem in 4 is count-a-pile. A new profile starts at level 2 (she knows the coins); like the other ladders it then moves one level at a time.

## Hints (every one stops short; only Pass shows an answer)
Wrong Check says only "not quite". Hint 1: "too much" or "not enough" (this is the first time the app says which). Hint 2: points at a coin to start with (e.g. "start with the quarter"). Then Pass: shows one way to make the amount.

**Changed 2026-12-23 after her iPad try-out:** a change to the table dismisses the hint on screen (a live over/under meter would make the hidden total visible). Hint after any change: too much / not enough / exactly, for the table as it is, as often as she asks (it counts as one hint). A second Hint with no change: a coin to try. Then Pass. Count-a-pile hints: count the biggest coins first; then count on.

## Constraints from the code (true today; builder must verify)
- `Problem` is `{op, a, b, level}`; `Op` is a closed list of four. Number sense reuses `Problem` with placeholder fields plus an optional `sense` field (`src/core/types.ts`); the same pattern (an optional `money` field) is the cheapest route.
- Progress is `version: 12` with a ladder per kind (`numbers`, `shapes`, `blocks`); coins need their own ladder, so **version 13 and a migration**.
- `session.ts` picks problems, scores and compares (`same`, `senseKey`); the UI chooses a renderer in `app.ts` by problem kind.
- There is no tap-to-add input today (only the number pad and tap-to-choose). Coin tray and table are a new input.
- Layout checks (Playwright `shots.mjs`) must cover the new screen on the existing four views; the problem must not resize when a hint shows.

## Approaches considered
1. **Count and type only.** Cheapest (existing input), but it is the Grade 2 drill and not what she enjoys. Rejected as the main mode.
2. **Build an amount, plus count a pile, in stages (chosen).** Matches what she liked and the curriculum; costs a new input.
3. **Build only.** Misses typed counting, which is the Grade 2 outcome. Rejected.

## Decided by the user
- Build-an-amount is the main mode; running total hidden; Check, hints and Pass like the rest of the app.
- Pennies kept in levels 1-4; later amounts rounded to 5¢.
- Level 4 (limited tray) is not in this build. Levels 1-3 approved.

## My calls (correct them if wrong)
- Over/under only in Hint 1, not on every wrong Check.
- Start a new profile at level 2.
- Count-a-pile at about 1 in 4.
- Coins as a new ladder (`money`), version 13; release 1 = levels 1-4 only.
- Level 4's limited tray and level 8 may be dropped if they feel like traps.

## Calls from the builder check (2026-12-22; my calls, correct if wrong)
- **Scope of this build = levels 1-3 only (amounts to 100¢, whole-cent answers; user dropped level 4 on 2026-12-22).** Levels 5-8 (dollar coins, bills, "$2.35" entry, "fewest coins") are a later spec. That settles the decimal-entry question (the pad stays digits only) and drops level 8 for now.
- **Scoring and levelling:** money is its own ladder with one level state, shared by build and count-a-pile, scored and moved like number sense (one `OpState`, same stars/day/world plumbing). Wrong Checks and hints count as they do for typed answers. The builder checks `scoring.ts`/`adaptive.ts` and picks `targetMs` (scaled by coin count) from how the other kinds do it.
- **Hint 2** is chosen from the current table state: the largest coin that still fits what is left (greedy is enough because pennies are always in the tray, so any remainder is reachable). If her coins are already over, it says to take the biggest coin off. A solver is only needed if level 4 (limited tray) is built.
- **Existing v12 profiles** migrate with money unlocked at level 2, with no welcome (number sense has none either; money just starts mixing in at about 1 problem in 6).
- **Shuffled piles (level 3+):** hint text only, no reordering.

## Left to the builder
- Exact coin art, tray/table layout and sizing, touch targets, sound.
- Amount generation rules and the share of problems that are money; how the share fades.
- Whether the table lets coins stack, and the maximum number of coins.

## Future levels (not in this build; come back to these)
- **Level 4, limited tray:** the tray lacks some coins so only some routes work (the "different ways" idea as a puzzle). Needs a generator that guarantees a solution. Add after seeing her play levels 1-3; drop if it feels like a trap.
- **Levels 5-7, Grade 3:** loonie and toonie (to $5, shown "$2.35"), then $5/$10/$20 bills (to $50), then $50/$100 bills (to $100). Amounts are multiples of 5¢. Needs a decimal or dollars-and-cents entry for count-a-pile (the pad is digits only today) and a progress version bump.
- **Level 8, "fewest coins":** a puzzle, not curriculum; Check would need the minimum coin count and a non-scolding message.
- **Later topics:** making change (BC Gr4: counting up, counting back, decomposing), a cash-rounding puzzle (nearest 5¢), simple budgets (Gr5-6). BC Grades 7-9 money content not yet checked.

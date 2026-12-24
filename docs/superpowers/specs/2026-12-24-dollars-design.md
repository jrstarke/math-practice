# Dollars (Grade 3 money): a second money ladder

Status: BUILT on feat/dollars (2026-12-24; approved by the user, builder check done), awaiting final review and merge. Follows `2026-12-22-coins-design.md` (coins levels 1-3) and `2026-12-23-coins-level-4-design.md` (the purse). Research: `docs/research/2026-12-22-coins-and-money.md`.

## Intent
Coins (levels 1-4) are the BC Grade 2 skill: mixed coins to 100¢. **Dollars is the Grade 3 skill**: "fluency with coins and bills to $100, totalling mixed coins and bills, different combinations making the same amount". Her arithmetic is already Grade 3-4 (mult 5, div 6) and she enjoys build-an-amount (the Duolingo "make 0.27" moment). Dollars keeps that game and grows the money: loonie and toonie, then bills, to $100.

## What she sees
Same two problem types as coins, now in dollars.

```
Make $3.45                          table: [$2] [$1] [25¢] [10¢] [10¢]
tray:  5¢   10¢   25¢   $1   $2
```
```
[$2] [25¢] [25¢] [10¢]     How much money?     = $ [ ] . [ ][ ]
```
- **Build-an-amount (about 3 in 4):** tap coins and bills from the tray onto the table, press Check; the running total is hidden; any combination that adds up is right; Check on an empty table is ignored. Hints and Pass work as at coins (below).
- **Count-a-pile (about 1 in 4):** a pile of coins and bills; she types the total.
- **Typed totals use a fixed decimal point (user choice A, 2026-12-24).** The answer boxes show `$ [ ] . [ ][ ]` with the point and dollar sign drawn; she types digits only and the pad stays digits-only. "345" means $3.45. Digits fill from the right (as in every typed answer in the app), so typing 3, 4, 5 shows `.03`, `.34`, `3.45` in turn.

## The three dollars levels
All amounts are multiples of 5¢ (cash rounds to 5¢; user decision) and **never the value of one piece in that level's tray**. All pieces are listed by cents: 5, 10, 25, 100 (loonie), 200 (toonie), 500, 1000, 2000, 5000, 10000 (bills).

| Level | Tray (no pennies) | Build amount range | Count pile |
|---|---|---|---|
| Dollars 1 | nickel, dime, quarter, loonie, toonie | $1.05-$5.00 | 3-6 pieces |
| Dollars 2 | + $5, $10, $20 bills (second row) | $5.05-$50.00 | 4-7 pieces |
| Dollars 3 | + $50, $100 bills | $20.05-$100.00 (build stops at $99.95: $100.00 is the $100 bill, so the rule excludes it) | 4-7 pieces (a pile may total $100.00) |

Count piles are shuffled, and their total is in the level's range and a multiple of 5¢. The answer boxes per level are fixed (3, 4, 5 digits, so $100.00 = 10000 fits): the box count never changes with the particular answer. The typed-answer limit for a dollars problem is that number (the global `MAX_ANSWER` of 4 stays for the arithmetic).

## Hints (all stop short; only Pass shows an answer; same scheme as coins)
- Build: a change to the table dismisses the hint. Hint after a change: too much / not enough / exactly. A second Hint with no change: the largest piece that still fits ("Try adding a toonie ($2.00)." / "Try adding a $10 bill."), or "Try taking off the biggest piece." when over. Then Pass, which shows one way (largest first: "One way: $20 + $10 + 25¢ = $30.25" style). Largest-first is always a valid way here (Canadian denominations, nickel in every tray).
- Count: "Start with the biggest piece: $2.00.", then running totals ("$2.00, $2.25 ... what comes next?"), then Pass-only with the answer's ghost digits.
- Amounts in text are written as dollars from dollars level 1 ("$3.45", "$0.25" never appears: ranges start above $1).

## Progress: a second ladder, v14
- `Progress.version` 14: new `dollars: OpState` (own ladder, levels 1-3, `DOLLARS_MAX_STAGE` 3, usual 10-problem calibration) and `dollarsOn: boolean`.
- **Unlock: the first time the coin ladder reaches level 3.** Once on, it stays on even if she drops back to coin level 2. No announcement (number sense and coins had none).
- Migration from v13: `dollars` fresh (level 1), `dollarsOn = money.level >= 3`. Her current save (money level 2) migrates with it off. The v13 key is read once and never written, like every earlier version.
- Dollars is scored apart from coins; a dollars problem counts only at her dollars level (the existing rule).

## How often (my call)
Money stays about 1 problem in 6 overall. With dollars off, nothing changes (the rng is drawn exactly as today; seeded tests keep passing). With dollars on: let `wc` and `wd` be 1, or 0.25 once that ladder is mastered (top level, a full window of 5 at mean >= 0.8). The chance a problem is money is `base x (wc + wd) / 2`, and a money problem is dollars with chance `wd / (wc + wd)`. Both unmastered: 1/6 of problems, half each. Both mastered: a quarter of that.

## Approaches considered
1. **Extend the one money ladder to levels 5-7.** No version bump, smallest build, but she cannot see a loonie before she masters the purse, and a level she dislikes blocks the rest.
2. **A second ladder, "dollars" (chosen by the user, 2026-12-24).** One more version bump, but no gate, it matches the Grade 2 / Grade 3 split, and each skill fades out when it is mastered.
3. **Make the purse a flag on any level-3+ build problem.** Undoes something that is live; dropped.
For typed totals: A fixed decimal point (chosen); B dollar and cent boxes with a "." key (new key and cursor logic); C tap one of three totals (cheap, but guessable and less like prices).

## Constraints from the code (true today; builder must verify)
- Coins live in `src/core/money.ts` (`COINS`, `rangeFor`, `makeMoneyProblem`, `moneyMatches`, `moneyKey`, `greedyCoins`, `passCoins`), hints in `operations/moneyHints.ts`, drawing in `ui/moneyProblemView.ts` (`renderTray`, `renderMoneyProblem`), wiring in `app.ts`. `Money` is `{mode, level: 1|2|3|4, answer, pile?, purse?}` and its `level` is the coin ladder's.
- Answers are whole numbers (cents here), typed with `pressKey(state, key, maxLen)`; the boxes come from `answerBoxes(vm)` (digits fill from the right, columns count from the ones place).
- `nextProblem(...)` draws the money share after number sense (`session.ts`); `recordResult` scores a problem only at its ladder's level.
- Existing coin levels, keys, share and hints must not change when dollars is off.

## Goals / non-goals
- Goal: a Grade 3 money step that is the same fun game, and that never blocks her.
- Non-goals: pennies (not in dollars), making change and decimal arithmetic (BC Grade 4), a cash-rounding puzzle, "fewest coins", prices or shopping, a purse at dollars levels, bills above $100.
- Anti-goal: a big new input that is harder than the money. The fixed point is the only new thing she types.

## Left to the builder
Art for loonie, toonie and bills (bills are drawn rectangles tinted like the real ones: $5 blue, $10 purple, $20 green, $50 red, $100 brown); sizes; the second tray row's layout; how the table holds wide bills (cap stays 20 pieces); sound; how the data model names dollars vs coins problems (a `kind`, a separate field, or a shared type), as long as the coin problems, keys and `Money` values already in use do not change.

## My calls (correct them if wrong)
- The three ranges and tray contents above; pile lengths; count share 1/4; the share formula.
- $100.00 can be a count-pile total but never a build target (the "never one piece" rule wins; the builder check noticed the clash). Likewise $5.00 is a valid build target at Dollars 1 (no $5 bill there) but not at Dollars 2-3.
- The typed-answer limit per level (3/4/5 digits) and fixed box counts.
- Dollars level 1 starts every new profile; no welcome.
- A Coins row and a Dollars row in the hidden progress panel (it shows neither coins nor money today; small, and we need to see the ladder).
- A dev-only URL switch to force dollars on, as `?moneyShare` does for coins.

## Tests the plan must have (and Review Focus)
- Generator, many seeds: amount in range, multiple of 5¢, never a single piece's value, reachable (always); count piles total correct, pieces from the level's tray, shuffled.
- Display: cents to "$3.45" and the fixed-point boxes (3, 4, 5 digits); typing 3, 4, 5 shows `.03`, `.34`, `3.45`; $100.00 fits.
- Hints and Pass: largest-first way valid for every target in every range; hint texts name pieces correctly ("$10 bill", "toonie").
- Progress: v13 -> v14 migration (her save: money level 2 -> `dollarsOn` false; money level 3 -> true); unlock fires once when the coin ladder first reaches 3 and persists after a drop; corrupt `dollars` rejected; dollars level 4 rejected.
- Share: dollars off draws exactly as today; on, the formula above (statistically, over many seeds).
- Review Focus: a typed answer with the wrong digit count (e.g. "5" for $5.00); Check on an empty table; the table at the 20-piece cap with wide bills still fits its box; two-row tray taps at 44px on the smallest phone view; rotating mid-build keeps her pieces.
- Layout: a dollars flow in `money-shots.mjs` on all six views (levels 1-3, build and count).

# Short division with the remainder inside the bracket, and the missing-factor view

Status: BUILT on feat/short-division-inline (local, not pushed), awaiting the dev check on her iPad. Approved by the user 2026-12-30. Builds on `2026-12-24-stacked-mult-div-design.md` (the stacked layout, built and on dev).

## Why

The user compared placements for the small remainder boxes in stacked division and chose the notation on Wikipedia's "Short division" page: the remainder is a small digit raised at the upper right of the digit it came from, inside the bracket, right before the next digit (950 ÷ 4: a small 1 between the 9 and the 5, so it reads 15). They also like "3 times what is 84" and want it in the app. Neither is for her teacher's convention (her teacher is probably teaching below this level); the Wikipedia layout is the general convention.

## What changes

### 1. Small remainder boxes inside the bracket (stacked division only)

- The row of small boxes between the answer and the bar is removed. The small boxes move into the dividend row, in the gap after each digit except the last: `n - 1` boxes, one per carry, raised so they sit at the digit's upper right and read as the front of the next digit.
- The big answer boxes stay above the bar, one over each dividend digit. Digits still fill from the right, a lone 0 is still replaced by the next key, and 345 ÷ 5 = 69 still leaves the first box empty.
- The boxes keep their identity: `data-scratch` is still the column of the digit the remainder joins, so focus, typing, Check returning to the answer, and "never scored" are unchanged. Hints still do not fill them.
- Each small box gets a tap area of at least 44 px (the box itself can be smaller). The area may extend over the neighbouring dividend digit, which is not tappable.
- One row shorter than today, which frees height for the hint picture.
- Facts, ×, + and − do not change. Stacked × keeps its carry boxes above the numbers (as addition).

### 2. Missing-factor view of stacked division

- About 1 in 3 stacked division problems is shown as `3 × ▢▢ = 84` instead of the bracket. (My call: 1 in 3, the same share as the blank shapes.) The problem is still `84 ÷ 3`; the answer is still the quotient; scoring, hints, Pass and entry are unchanged.
- It is a single line like the existing blank problems: the divisor, `×`, the answer boxes (the level's fixed `maxAnswerLength`, so the box count gives nothing away), `=`, the dividend. Digits fill from the right.
- Only for stacked division (a 2+ digit factor that is not 10 or 100). Division facts stay `42 ÷ 6 = ▢` and multiplication is unchanged.
- It is a display choice made when the problem is picked, not a new problem family: no ladder, no progress data, no migration.

## Approaches considered

- Placement of the small boxes: between answer and dividend (built), below the dividend, above the answer, inside the dividend row, in gap columns. The user chose inside the dividend row (the Wikipedia notation). Gap columns were rejected earlier: they break the hint ghost digits' place numbering.
- Missing factor: (1) a display of the same stacked division problems, (2) a new multiplication blank shape with its own ladder and a progress migration, (3) only on stacked division with its own hints. The user chose (1).

## Non-goals

- No missing-factor for multiplication or facts; no new ladder; no progress-data change.
- No timing or analytics (declined for now).
- No change to hints.

## Anti-goals

- The missing-factor form must not be harder to enter than the others.
- The inline boxes must not make the problem unreadable on the narrow views.

## Constraints and checks

- BC teaches missing numbers with × and ÷ from Grade 4 (curriculum page, "all operations"; examples are add/sub). This is ahead of her, as stacked division already is.
- Seeds: picking the view takes one extra random draw, only for stacked division problems. Existing seeded tests for those problems may shift; tests that need a fixed view set the share to 0 or 1.
- Layout: the width now includes the gap after each digit. `shots.mjs` must be rerun for × and ÷ at levels 7 and 8 on all four views, with the hint pictures, and the tap area measured on se.
- Test first for the new view, the box placement and columns, the share, and that the answer, scoring and entry are the same in both views.

## Left to the builder

The gap width and raise, the exact tap-area CSS, the name of the field that marks the missing-factor view, and how the share is passed (it follows `shapeShare`).

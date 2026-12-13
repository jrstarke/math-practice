# Number sense: skip-counting and place value — design

Date: 2026-12-13. Size: project. Follows the pattern of blank shapes (`2026-11-20-blank-shapes-design.md`) and block problems
(`2026-11-23-block-problems-design.md`): a style of problem with its own ladder that starts at the bottom for everyone. Research:
`docs/research/2026-11-19-bc-curriculum-gaps.md`, `2026-11-20-bc-curriculum-recommendation.md` (this is item 2 of its list).

**Status: APPROVED by the user 2026-12-13; built on branch feat/number-sense.** The user chose the question styles (A, B, D, E), Approach 1 (two ladders), and
"stage 3 of place value is numbers only, no hundreds flat" on 2026-12-09 to 2026-12-13.

## Intent and why

The app drills arithmetic, but BC Grade 2 and 3 number sense is not arithmetic and is not in the app yet:
- Grade 2: skip-counting by 2s, 5s and 10s, forward and backward from any start; tens and ones; "the digit 4 in 49 has the value of 40".
- Grade 3: place value to 1000 (100s, 10s, 1s), the value of a digit by its place, and 0 as a placeholder (BC's example: in 408 the zero means 0 tens).

Skip-counting is the road into multiplication (she is at multiplication 4); place value is what the column hints and the block
problems quietly assume. Both can be practised as short questions that mix in with the maths she already does.

Success: about 1 in 6 problems is a skip-counting or place-value question; each kind has its own three stages that start easy for
everyone and move up and down with how she does; a miss here never lowers an arithmetic level, and arithmetic never decides which
stage she gets; every hint stops short of the answer; everything fits on her iPad in both orientations.

## What the child sees (the four styles the user chose)

| Style | Kind | Question | Answer |
|---|---|---|---|
| A, type the next number | skip | a row of numbers counting by 5s, say `10, 15, 20, 25, ?` | type the number into the blank |
| B, fill the gap | skip | `12, 14, ?, 18, 20` | type the missing number |
| D, what is the digit worth | place | `In 49, what is the 4 worth?` with the 4 marked in the number | tap one of three numbers (`4`, `40`, `90`) |
| E, blocks to number | place | a picture of rods and squares, "What number is this?" | type the number |

Not chosen and not built: C (number-line hops) and F (build it, 60 + 8).

A skip row always shows five slots with one blank, so the step is always plain from the numbers shown. A: the blank is the fifth
slot, four numbers shown. B: the blank is the second, third or fourth slot, never an end. D reuses the tap input the block
problems built (three buttons, a tap is the answer, a wrong one is disabled), with numbers in the buttons instead of block pictures.
E reuses the typed answer with the block drawing in a dashed circle, as the block problems' question does.

## Stages

Two ladders, scored apart from arithmetic and from each other, each three stages.

**Skip-counting (`skip`)**
1. Style A only, by 5s and 10s, counting up, starting at a multiple of the step, all numbers 0 to 100.
2. Styles A and B equally, by 2s, 5s and 10s, counting up from any start, all numbers 0 to 100.
3. Styles A and B equally, counting down by 2s, 5s and 10s from any start (never below 0), and counting up or down by 10s or 100s through the hundreds (all numbers 0 to 1000, any start; BC Grade 3: "counting by 10s, 100s; bridging over a century"). Half the problems are each kind.

**Place value (`place`)**
1. Style E, two-digit numbers (10 to 99; about 1 in 5 a multiple of ten, so a picture of rods alone appears).
2. Style D, two-digit numbers, asking about the tens digit or the ones digit about equally.
3. Style D, three-digit numbers from 100 to 999 with a 0 in the tens or ones place in about half of them. It asks about a digit
   (`In 305, what is the 3 worth?` 300; `what is the 0 worth?` 0). Numbers only: no hundreds-flat picture (see "Non-goals").

**The three choices in D:** the right worth, the digit's plain face value when that differs (`4` for the 4 in 49), and the value the
digit would have in another place (`90` for the 9 as if it were in the tens place, `400` for the 4). For the ones digit the face value
is the right answer, so the other two are what the digit would be worth in the tens place and in the hundreds place (the 9 in 49: `90`, `900`); always three distinct numbers. Which button holds the right one is random, and the order of the three is not by size, so the right one is neither always the smallest nor the largest. The builder works out the exact distractor rule (and the 0 case: `0`, plus two plausible wrong ones).

**Which stage:** from her ladder for that kind, with the usual mix (70% her stage, 20% one below, 10% one above, never past 3), and a
ladder starts at stage 1 with the 10-problem calibration, like every other ladder. The stage is not capped by her arithmetic level:
the user's rule is that readiness for a new style is not arithmetic skill, and counting by 5s is not tied to how well she adds.

## Frequency and where it sits

- `NUMBER_SHARE = 1/6` of all problems, whatever the operation (user's default from the brainstorm). The draw happens first, before
  an operation is chosen; the two kinds are equally likely, so each is about 1 in 12. Every other draw (operation mix,
  1/3 shapes, 1/4 of the non-shapes as blocks) is unchanged and applies to the other five in six.
- None during the 3-problem welcome after an unlock (the new operation's first problems stay all about it).
- A dev-only `?numberShare=<0..1>` URL value (stripped from builds, as `shapeShare` and `blockShare`) sets the share for tests and the layout check.

## When she has it: the share fades

- A ladder is *mastered* when it is at stage 3 and its window is full with a mean of 0.8 or more (the usual up-test, which cannot move her past 3). While mastered, its share is a quarter of normal (about 1 in 48 of all problems instead of 1 in 12): occasional review, never gone.
- If a window later falls below that, or she is moved down a stage, the ladder is no longer mastered and its share returns to normal. A slip is practised again.
- The two kinds fade independently; the draw is still 1 in 6 overall until one is mastered, then the mastered kind is drawn a quarter as often and the freed share goes back to ordinary problems. Same idea as the review weight of arithmetic level 9. The builder tunes the quarter.

## Scoring and progress

- A problem's result scores only its own ladder (`skip` or `place`), and only when its stage equals the ladder's current level, exactly
  as shape and block problems score today (shapes/blocks use the same `update` with a cap of 3). It never moves an arithmetic
  level, never unlocks anything, and a miss never lowers one. Clean answers, the streak, the total, the day count, the day streak,
  Robo and the world all react as they do for any right answer.
- Progress version 12 adds `numbers: { skip: OpState; place: OpState }` (each `initialOpState()`: level 1, 10 calibration problems).
  Save key `math-practice-progress-v12`; the v11 key is read once and never written, so a rollback still finds her last v11 save.
  Every field she has now is kept.
- The hidden progress panel (long-press on mute, `src/ui/debugPanel.ts`) also lists the two new ladders (stage and calibration left), so
  her levels can be read after the update; its Copy button copies the full JSON, which already holds them.
- The repeat check (`same`) must tell two problems apart by kind and by what is asked (skip: start, step and where the blank is;
  place: the number, the style and, for D, which digit), so the same sequence in a different gap is a different problem.

## Hints (every one stops short; only Pass shows the answer)

- **Skip (A, B):** hint 1 names the jump (`Each number is 5 more than the one before.` / `...5 less...`). Hint 2 points at the blank's
  neighbour (`The number before it is 25. What is 5 more than 25?`). It does not say the answer. Then Pass.
- **E (blocks to number):** hint 1 `4 tens`, hint 2 `and 7 ones` (the block problems' counting hints, tens first, stopping before the
  total). Then Pass.
- **D (tap):** hint 1 is text, `The 4 is in the tens place. What is one ten worth?`; hint 2 dims one wrong choice and never the right one
  (the block problems' dim). After a wrong tap there is no dim hint (it would leave only the right choice); a dim already shown stays.
  Then Pass.

## Non-goals

- Style C (number-line hops) and style F (build it as 60 + 8).
- **The hundreds flat.** Not in this build: stage 3 of place value is numbers only. When it is wanted later, the notes are in
  `.context/decisions.md` (2026-12-13): the usual drawing is a gridded 10x10 square at the same cell size as a rod (a flat is 10 rods wide),
  three flats are too wide for the three side-by-side choices at today's scale, and it needs its own smaller cell rule in `renderBlocks`
  (which draws tens and ones to 99 only) and layout-check updates.
- Later grades (BC, checked 2026-12-13), which the ladders can grow into with more stages but this build leaves out: place value to 10 000 (Grade 4) and to 1 000 000 (Grade 5); skip-counting by any number from any start (Grade 3) becoming multiples tied to multiplication (Grades 4-5); and pattern rules ("what is the rule?", Grades 3-5).
- Even and odd, comparing and ordering, skip-counting by 3s or 4s (a multiplication-table matter), numbers past 1000, decimals, fractions, money.
- A new unlock, a new Robo scene, new sounds, choosing a kind by hand, timed drills.

## Anti-goals

- A miss, or a hint, on a number-sense problem lowering an arithmetic level, or arithmetic level changing which stage she gets.
- Losing progress in the upgrade (v11 to v12 keeps every field).
- A tap choice answerable by its position or size rather than by thinking about the digit.
- A skip row whose missing number is ambiguous, or whose answer is negative or past its limit.
- Ordinary arithmetic becoming rare (it is still about five in six).
- Any change to today's problems, shapes and blocks when this is switched off (`numberShare=0` behaves as the current app).

## Constraints from the code (true today)

- `Problem` is `{ op, a, b, level, shape?, stage?, c?, form?, choices? }` and every route starts from `p.op` (`answerOf`, `resultOf`, `solve`,
  `targetMs`, `maxAnswerLength`, `matchesLevel`, the views, `recordResult`'s `opKey`). A number-sense problem has no operation. The sites
  that read `p.op` are `src/core/{arith,levels,solver,session,path}.ts`, `src/core/operations/{blockHints,shapeHints}.ts`,
  `src/ui/{app,problemView,blockProblemView,blankProblemView,horizontalProblemView}.ts` and `src/storage.ts` (welcome). All must still behave for existing problems; the
  builder decides how a problem says "number sense" (an optional field like `form`/`shape`, or a separate type) and how the sites tell.
- The tap input exists for block problems: `choices` on the problem, `wrongChoices` and `reveal.dimmed` in `app.ts`, `renderChoices` in
  `blockProblemView.ts`, the dim step in `blockHints.ts`, with the rule that a tap is the answer. D reuses it with number labels.
- The typed input is `numberPad.ts` and `src/core/entry.ts`; `maxAnswerLength` bounds what she may type (box count must not reveal more than the answer's digits needs).
- `renderBlocks(n)` in `pictureView.ts` draws the canonical picture of 0 to 99; E uses it as it is (a number of 10 to 99).
- The ladder machinery is `adaptive.ts` (`update`, `pickLevel`, `OpState`) and the share-and-stage pattern in `session.ts`/`shapes.ts`/`blocks.ts`.
- Storage is one key per version with one `upgradeVn` per step (`src/storage.ts`), with a validator for each saved version.
- Layout check: `.context/playwright/shots.mjs` (`.context/running.md`) adds `shapeShare=0&blockShare=0` to every flow except its own; a
  `numberShare=0` has to be added there too, and a numbers flow for the new kinds in the four views (ipad102-p, -p-tab, ipad102-l-tab, ip15).
- About 880 unit tests and `tsc` stay green. Her iPad is the target (810pt portrait; rotation must not break the layout); sequence numbers up to 1000 (four digits) in a row of five must fit.

## Approaches considered

- **1. Two small ladders, `skip` and `place` (chosen by the user, 2026-12-13).** Each scored apart from arithmetic and from the other;
  progress v12. Follows the shapes and blocks pattern. A struggle with place value cannot hold back her counting, and the panel shows each one.
- **2. One combined ladder.** Simpler storage, but a child who counts well and reads digits badly (or the other way round) is held to one stage. Not chosen.
- **3. Fold them into the existing arithmetic ladders.** Ties counting to the arithmetic level, which the user's rule rejects (new styles start at their own bottom). Not chosen.

## Decided by the user

- Question styles A, B, D, E (not C, not F).
- Two ladders (Approach 1).
- Stage 3 of place value is numbers only; the hundreds flat is left out and its notes saved.

## My calls (marked so they can be corrected)

- About 1 in 6 of all problems, half each kind, drawn before the operation is chosen; none in the welcome.
- The fade (quarter share at stage 3 with a clean window) and the 100s step in skip stage 3.
- The stage tables above (skip 1/2/3, place 1/2/3, the tens through the hundreds in skip stage 3).
- No cap from her arithmetic level; the stage cap is 3 only.
- Hint wording and the D hint order (a text hint first, then the dim).
- The distractor rule for D (face value, a digit as if in another place), random position, not sorted by size.
- Progress v12 and its key; the panel shows the two ladders.
- Skip rows always show five slots with one blank (A at the end, B in the middle), so the step is always readable.

## Left to the builder

- How a problem records its kind (see Constraints) and how the sites that read `p.op` handle it; `answerOf`, `matchesLevel`, `targetMs`
  (a generous value in line with the arithmetic ones), `maxAnswerLength`, the repeat check, and the hints.
- The generators and their tests: sequences obey the stage table (all numbers in range, unique blank answer, never negative), D's three choices are always distinct and contain the right one, the face-value case, the 0 case.
- The views: the skip row (fitting five numbers up to four digits wide, with the blank as the answer boxes), the digit-marked number for D, the E picture and prompt; the layout on the iPad in both orientations and small phones.
- Where Hint and Pass sit for D (the pad is hidden as for block taps) and the VoiceOver labels of the three number buttons.
- Exact hint wording, the exact D distractor values, the E share of multiples of ten, and the stage targets.
- Tests: each stage's generation; no hint reveals the answer before Pass; a number-sense miss never changes an arithmetic ladder or unlocks anything; `numberShare=0` leaves today's behaviour; v11 to v12 keeps every field; the Playwright flow covers every style and stage in the four views.

# Block problems (add/sub drawn and answered as base-ten blocks) — design

Date: 2026-11-23. Size: project. Builds on the add/sub levels, the blank shapes (`docs/superpowers/specs/2026-11-20-blank-shapes-design.md`,
whose pattern this follows) and the base-ten block drawing in `src/ui/pictureView.ts`. Mockups the user approved:
`.superpowers/brainstorm/292571-1795401817/content/block-problems.html` (git-ignored; three iPad-portrait sketches).

**Status: DRAFT, awaiting the user's approval.** The user chose approach A and the defaults below on 2026-11-23.

## Intent and why

The child (Grade 2, BC) has taken an interest in blocks. Base-ten blocks are the standard way Grade 2 place value and
add/sub are taught, and the app already draws them, but only inside hints. This puts them to work as the problem itself:
a sum can be shown as blocks, and the answer can be a number she types or a block picture she taps. Reading a block
picture as a number, and building the picture for a number, is the Grade 2 place-value skill; the current problems
only ever test the digits.

The four ways a problem can be shown and answered (user's 2x2):

| Question | Answer | Input |
|---|---|---|
| number (`23 + 15 = ?`) | number | number pad (today) |
| **blocks** (two block groups, `+`) | **number** | number pad |
| **blocks** | **blocks** | tap one of three block pictures |
| number | **blocks** | tap one of three block pictures |

Success: a share of add/sub problems appear as one of the three new forms; blocks questions are drawn the way the hint
pictures are drawn; tapping a block answer works like typing a number (right is right, wrong tries again, Pass shows
it); the three block pictures are plausible (they catch the common mistakes), never give the answer away, and fit
across the iPad in portrait and landscape; and a miss on a block problem never costs her an arithmetic level.

## Goals

- **A "form" on ordinary add/sub problems.** Three new forms alongside today's: `blocks-number`, `blocks-blocks`,
  `number-blocks`. No new operation and no new unlock. A block form applies to an ordinary `a op b = ?` problem; it is
  never combined with a blank shape (a problem has a shape or a block form, not both).
- **Question as blocks.** Two groups of blocks, each in the dashed circle the hint pictures use, with the operator
  between (`+` or `−`), as in the mockup. Flats (hundreds) are out of scope (below); each group is tens as rods and ones
  as unit squares, in the app's existing shapes (flat 5x5, rod 1x5, square) and its existing sizing rules.
- **Answer as blocks.** Three block pictures, tap one. One is correct; the other two are plausible wrong ones built
  from her typical mistakes: tens and ones swapped (43 for 34, when the digits differ), off by one rod (the
  forgotten-carry/borrow error), off by one square, and pairs built from those (off by two squares, off by a rod and a
  square, the swapped number off by one), so the right one is sometimes the smallest or largest of the three, not
  usually the middle one. 0 is never a picture (it would draw empty): a tap form never has 0 as its answer or a choice
  (the typed form may). Every picture is drawn in the canonical form (at most 9 squares),
  so the correct picture is never also "equal to" a wrong one. The wrong pictures are distinct from each other and from
  the right one, and a wrong value is never negative or past 99. The correct picture sits in a random position.
  Neither the position, the size, nor the picture's shape (e.g. only the correct one having squares) gives the answer
  away more than the others do.
- **Tapping is answering.** A tap on a picture is her answer immediately (no separate ✓). Right: the same
  "correct" response as a typed right answer. Wrong: the picture dims and is disabled, the same "wrong" response as a
  typed wrong answer (shake/red as today), she picks again; only Pass shows the answer.
- **Their own ladder, starting at the bottom for everyone** (the shapes rule): per operation (addition,
  subtraction), a 3-stage block ladder using the existing adaptive machinery (5-answer window, 10-problem
  calibration, up on a good window, down on two misses). Stage 1: results to 20 (arithmetic levels 1-2). Stage 2:
  two-digit, no carry or borrow (levels 3-4). Stage 3: two-digit with a carry or borrow, results to 99 (the
  next arithmetic levels up to the last two-digit one). Her arithmetic level caps the stage. The exact level numbers are the
  builder's to read off the levels table. A miss on a block problem scores on the block ladder only and never lowers
  her add/sub level; a clean answer never raises it; streak, total, day streak, Robo and the world react as today.
- **Frequency (user's default):** about 1 in 6 of all add/sub problems uses a block form: the shape draw (1 in 3, unchanged) comes first, then 1 in 4 of the non-shape problems becomes a block form, so a problem is never both and ordinary problems stay about half. The three forms are chosen about
  evenly. The stage comes from her block ladder (mostly her stage, sometimes one below, sometimes one above, never
  past the cap), as for shapes. - **No block form during the 3-problem welcome** after an unlock, like shapes.
- **Hints, kept short and never giving the answer** (user's default):
  - Tap-answer forms: one hint dims one wrong picture. With three pictures a second dim would leave the answer alone,
    so there is exactly one such hint; after that only Pass shows it. After a wrong tap there is no dim hint at all
    (it would leave only the right picture); a dim already shown before the wrong tap stays.
  - Typed forms (`blocks-number`): hints count the blocks (tens first, then ones: "3 tens and 5 ones") and stop before
    the total; only Pass shows it.
- **Scoring and typed behaviour are unchanged** for the typed form (same pad, same answer boxes, same faded/shake).

## Non-goals

- Hundreds (flats): wait until the pictures fit on the screen alongside the question.
- Place-value reading with no operation ("what number is this?", "show 342"), the curriculum's place-value item. The
  tap-to-choose input built here is meant to carry it later.
- Multiplication or division as blocks, and blocks combined with blank shapes.
- Dragging, building or trading blocks by hand; new sounds or Robo scenes; choosing a form by hand; timed drills.

## Anti-goals

- Losing existing progress. The save moves to v11 (adds the block ladders); every field she has stays, and the v10 key is
  read, never written, so a rollback still finds her last v10 save.
- A block miss costing her an arithmetic level, or a new form dropping her into problems she has never seen.
- A picture choice she can get right by looking at the pictures' shape rather than the numbers.
- Ordinary problems becoming rare: they stay about half of add/sub problems.
- Any change to how today's problems, shapes and levels behave when no block form is used.

## Constraints from the code (what is true today)

- `Problem` is `{ op, a, b, level, shape?, stage?, c? }`; `answerOf(p)` is the only correctness check; the typed answer
  is compared in `src/ui/app.ts`.
- Add/sub render with the column view or, for a shape, `blankProblemView.ts`; × and ÷ with the horizontal view. There is no
  view that draws blocks as the question and no non-pad answer input: `numberPad.ts` is the one input and
  `src/core/entry.ts` the typed-answer state (`pressKey`, faded/focus). A tap-answer form needs its own answer state.
- `pictureView.ts` already draws rods, squares and flats and computes their size (`--picture-cell`, `--unit`) to fit; the
  hint-specific parts (reveal state, highlight, pile) are separate from `renderPart`/`renderGroup`.
- `nextProblem`, `recordResult` (`src/core/session.ts`) and `src/core/shapes.ts` show the pattern for a second ladder:
  `Progress.shapes: Record<ShapeKey, OpState>`, `SHAPE_SHARE`, `SHAPE_MAX_STAGE`, `stageCap`, `src/core/shapeTables.ts`,
  progress v10 with one upgrade function per version in `src/storage.ts` (older keys read once, never written).
- Repeat check compares `op, a, b` (and shape); a block form must be part of what makes two problems "the same", or else
  the same sum may not repeat back to back in a different form.
- Hint pipeline: `solve(p)` returns `Step[]`; shapes have their own (`shapeHints.ts`). The dim-a-picture hint is not a
  `Step` of that kind and needs a way into `app.ts`.
- Tests: ~850 unit tests and `tsc` must stay green; the Playwright layout check (`.context/running.md`, `shots.mjs`)
  screenshots problems per view and checks nothing overlaps; it needs a block-form flow in all four views.
- Her iPad is the target (810pt wide in portrait; rotation must not break layout); the three pictures must fit across at
  that width and in landscape.

## Approaches considered

- **A. A presentation variant of her existing add/sub problems (chosen by the user, 2026-11-23).** A `form` on the problem,
  a new question view, a tap-answer input, a small ladder of its own, progress v11. Follows the blank-shapes pattern, no
  new operation, small migration.
- **B. Place-value reading as its own topic** (a new kind of problem next to the four operations, with "what number is
  this?"). Not chosen: needs a topic concept and a bigger migration, and it is not what the user described. Can follow
  later on the same tap input.
- **C. Spike the tap input on the iPad first.** Not chosen: the user's approved mockups settled the layout.

## Decided by the user

- The 2x2 of question and answer forms, with blocks-to-number always typed and blocks-as-answer always tapped.
- Approach A, with: tapping counts as an answer and a wrong tap counts as wrong; block misses move only the block ladder;
  about 1 in 6 of all add/sub problems (1 in 4 of those that are not shapes, drawn after the shape draw, shape share unchanged at 1 in 3; option A, 2026-11-23); hints dim one wrong picture and never give the answer; hundreds wait.
- The look in the three mockups (blocks size, three pictures across, dashed circles).

## My calls (marked so they can be corrected)

- A tap is the answer at once (no ✓); a wrong picture dims and is disabled.
- Exactly one dim hint on tap forms (a second would give it away); counting hints on the typed form.
- The distractor set (swapped digits, off by a rod, off by a square), canonical pictures only, answer position random.
- Stage mapping: to 20; two-digit without regrouping; two-digit with regrouping (to 99).
- A block form never combines with a blank shape; the repeat check includes the form.
- The three forms evenly mixed; the stage mix as for shapes (70/20/10).

## Left to the builder

- Data shape: how a problem records its form (an optional field on `Problem` like `shape`), and how `answerOf`,
  `matchesLevel`, `targetMs`, `maxAnswerLen`, the repeat check and the hints consult it.
- The view: how the question is drawn (reusing `renderPart`/`renderGroup`, scaled to fit), how the three-picture
  answer row is laid out and sized for the iPad in both orientations and on small phones, where Pass and Hint sit when
  the pad is replaced, and focus/VoiceOver on the pictures (buttons with a label like "3 tens and 8 ones").
- The answer state for tap forms (and how Robo, streak, feedback and `markWrong`-style fading plug into it).
- The distractor generator's exact rules and its tests; the stage tables; exact hint wording.
- Tests: each form's problem generation obeys the stage table; the right picture always equals `answerOf`; the three
  pictures are distinct and valid; a block miss never changes the arithmetic ladder; no hint ever reveals the answer
  before Pass; the same numbers in different forms are different problems; unchanged behaviour with no block form;
  v10 → v11 keeps every field; the Playwright layout flow covers every form in portrait, landscape and a small phone.

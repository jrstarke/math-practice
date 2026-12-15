# Mental-strategy hints (design)

Status: approved by the user 2026-12-15 (option B, scope "facts only", the four rules below). Short design, no builder check.

## Why
BC Grade 2 teaches mental strategies (make 10, doubles, counting up and down through 10). Our add/subtract hints
walk a column sum with carry and borrow, which is odd for a one-digit fact like 8 + 5 ("the 1 carries"). Better hints
should build number sense and make the math more interesting for her (docs/research/2026-11-20-bc-curriculum-recommendation.md, item 3).

## Goals / non-goals
- Goal: hints for the fact levels (add 1-2, subtract 1-2) teach a strategy, shown with a ten-frame.
- Non-goal: larger levels (3+) keep their column hints, unchanged. Shape problems (`p.shape`), block forms and sense
  problems keep their own hints. No new problems, no new ladder, no progress change (stays v12).
- Anti-goal: a hint that gives the answer. Hints stop one step short; only Pass shows it (as today).
- Non-goal: a ten-frame she taps or moves (option C, later).

## Approaches considered
A text only (cheap, bridging 10 is hard to follow in words); **B text + ten-frame picture (chosen)**; C interactive
frame (new input, much bigger). Scope: facts only (chosen) vs. also the ones column of carry problems (rejected: mixes two styles in one hint).

## The four rules (user-approved)
1. Add, sum <= 10 (level 1): "start from the bigger number and count on". A double (4 + 4) says "that's a double".
2. Add, sum 11-18 (level 2): doubles and near doubles (6 + 7 = 6 + 6, then 1 more); everything else makes 10 (8 + 5: 2 more make 10, 3 are left).
3. Subtract, a <= 10 (level 1): "what do I add to b to get a?" (count up).
4. Subtract, a 11-18 (level 2): go down through 10 (13 - 6: 13 - 3 = 10, then 3 more).
Each hint tap reveals one step; the last step before the answer is the solved step (Pass only, ghosts the answer).

## My calls (not yet confirmed)
- A double is a = b; a near double is |a - b| = 1 (at level 2: 5+6, 6+7, 7+8, 8+9 and their swaps). The problem's a/b order is kept in the text.
- Make 10 tops up the bigger addend to 10 using the smaller (8 + 5, not 5 + 8).
- Ten-frame: 2 rows of 5; level 2 shows a second frame for the teens. Colours: first group blue, second orange (as the blocks' two colours).
- The picture rides a new optional `Step.frame` (like `Step.picture`) shown in the existing picture host; it respects Reduce Motion (no slide animation, just states).
- It is drawn only for strategy hints; other steps show no frame.

## Left to the builder
Exact wording of each step (kid-friendly, short, like the existing hints); the ten-frame's CSS and sizing inside the
picture host on the four test views; which Playwright views to run (running.md).

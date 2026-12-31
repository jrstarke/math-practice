# WIP (updated 2026-11-22)

## >>> RESUME HERE (updated 2026-12-31)
- **2026-12-31 (latest): STATE. main = dev = prod = 0d32c59.** Stacked mult/div, inline short division + missing-factor view, purse spare coin and the dev flags `?only=addition|subtraction|multiplication|division|coins` are MERGED and LIVE on prod (the flag only works on dev hosts). Branches feat/stacked-mult-div, feat/short-division-inline, fix/purse-spare-coin are merged. **Owed: her iPad checks** of stacked × and ÷ (small boxes in gaps, `3 × ▢ = 516`), the purse; then the older owed checks below.
- **2026-12-31 (latest): branch fix/purse-spare-coin (from feat/short-division-inline, local, not pushed).** (1) Level-4 coin purse always leaves at least one coin spare (13% of draws needed every coin; user feedback), fallback purse now {10:3,5:2,1:2}/37; one spare was the user's call. (2) Dev flag `?only=addition|subtraction|multiplication|division` asks just that op (works under vite dev AND on math-practice-dev.* hosts, never prod; ignored if the op is not unlocked; coins and number sense off while set) so the user can climb levels to test grade 4 multiplication. **PUSHED TO DEV 2026-12-31 (dev/main = b116a36).** Then `?only=coins` added (local, commit after b116a36, not pushed): every problem a coin problem (1 in 4 once coins are mastered). **Next: user decides push to dev.**
- **2026-12-30 (latest): SHORT DIVISION INLINE + MISSING-FACTOR VIEW BUILT on branch feat/short-division-inline, PUSHED TO DEV ONLY 2026-12-31 (dev/main = 546c656; prod and local main still 7300a37; was cut from feat/stacked-mult-div; dev/main/prod unchanged).** Stacked ÷ now uses Wikipedia-style short division: the small remainder boxes sit in the gaps between the dividend digits (place c's box before that digit), 44px tap targets, overlay layer so `top` text stays clean. One in three stacked divisions shows as `3 × [ ][ ][ ] = 516` (`Problem.asFactor`, display only, same answer and scoring, no ladder or migration; dev `?factorShare=0..1`). Spec docs/superpowers/specs/2026-12-30-short-division-inline-and-missing-factor-design.md, plan docs/superpowers/plans/2026-12-30-short-division-inline-and-missing-factor.md. Layout check: running.md item 14 (+ division-boxes.mjs); only the known failures. Bug found by screenshot and fixed: the first answer box was invisible. **Next: whole-branch review, then user decides push to dev; then her iPad check** (small boxes in the gaps easy to tap, the one-line `3 × ▢ = 516` readable). Worksheet trial (grade 2 / grade 4 layouts) was offered and not decided.

## >>> RESUME HERE (updated 2026-12-24, older)
- **2026-12-24 (latest): STACKED MULTIPLICATION AND DIVISION is BUILT on branch feat/stacked-mult-div (local, not pushed, not merged; main/prod/dev still 7300a37).** Mult and div levels 7-8 are stacked (× like addition with carry boxes; ÷ short division with answer boxes over the dividend and remainder boxes); facts and x10/x100 stay on one line. Spec docs/superpowers/specs/2026-12-24-stacked-mult-div-design.md, plan docs/superpowers/plans/2026-12-24-stacked-mult-div.md, research docs/research/2026-12-24-stacked-division-and-multiplication.md. 1345 tests, build clean, layout check running.md item 14, final review no Critical/Important. **Deferred minors:** (÷ 0 guard and bracket alignment fixed) picture clipped 3-15px at hint 3 on se-standalone / se-land / ipad6-p-tabs-tip. **Next: user decides merge/push (code-review high before a PR), then her iPad check** (boxes readable and tappable, small boxes easy to tap, digits shifting left while typing OK, 345 ÷ 5 with the empty first box, hint picture visible under the column).
- **2026-12-24 (later): stacked mult/div PUSHED TO DEV ONLY (dev/main = 9fe1ce8 = feat/stacked-mult-div; prod and local main still 7300a37).** Next: her iPad check on dev, then merge to main and push prod (ask first).
- **2026-12-24 (latest): STATE. prod = dev = main = 7300a37. DOLLARS (Grade 3 money, levels D1-D3) AND COINS LEVEL 4 (the purse) are MERGED and LIVE on prod and dev** (branches feat/dollars and feat/coins-level-4 are deleted; the two entries below that call them "local, not merged" are history). Spec docs/superpowers/specs/2026-12-24-dollars-design.md, plan docs/superpowers/plans/2026-12-24-dollars.md, decisions.md. Her real save is v13 and migrates to v14; dollars stay off until her coin ladder reaches level 3 (she is at coin level 2 and has not scored a coin problem yet). Dev preview of dollars: `?dollarsOn=1`.
  **Owed: her iPad checks.** Dollars (pieces readable and tappable, the two-row tray, the point boxes easy to type, digits filling from the right); coins level 4 (stack counts readable, empty stacks dimmed, hints, Pass); coins levels 1-3 (tray and table tap sizes, Check, hints follow the table, Pass shows one way, count-a-pile); friends and strategy hints (lists below).
  **Next candidates:** making change (design doc "Future levels"), the deferred coin minors (2026-12-22 COINS entry), release 3 (the world grows), roads/vehicles and a 4th friend, gentler streak, even/odd.
- **2026-12-24 (latest): DOLLARS (Grade 3 money, levels D1-D3) is BUILT on branch feat/dollars (local, not pushed, not merged); final whole-branch review pending.** Spec docs/superpowers/specs/2026-12-24-dollars-design.md, plan docs/superpowers/plans/2026-12-24-dollars.md, decisions.md. Coins level 4 (below) is live on prod and dev (702c1b0). **Owed: her iPad check of dollars** (pieces readable and tappable, the two-row tray, the point boxes easy to type, digits filling from the right) and the earlier coins checks. Dev preview of dollars: `?dollarsOn=1`. Her real save is v13 and migrates with dollars off until the coin ladder reaches level 3.
- **2026-12-24 (latest): COINS LEVEL 4 (the purse) is BUILT on branch feat/coins-level-4 (local, not pushed, not merged), 1 reviewer pass pending.** Plan docs/superpowers/plans/2026-12-24-coins-level-4.md, spec docs/superpowers/specs/2026-12-23-coins-level-4-design.md. main also has the unpushed hint-dismiss commit (c628c5d) and the plan. money-shots.mjs covers level 4 (all six views ok). **Owed: her iPad check of the purse** (stack counts readable, empty stacks dimmed, hints, Pass).
- **2026-12-23 (latest): COINS (levels 1-3) are LIVE on prod and dev** (main = prod = dev = 3e7fcff, feat/coins merged and deleted). **Owed: user iPad check of coins** (tray + table tap sizes, Check, hints follow the table, Pass shows one way, count-a-pile, her v12 save upgrades to v13 with money at level 2). Next candidates: coins level 4 / dollars and bills / making change (design doc "Future levels"), the deferred coin minors (wip 2026-12-22 COINS entry), release 3 (the world grows), roads/vehicles and a 4th friend.
- **2026-12-22 (latest): STATE.** prod = dev = main = e96b0a6 (local main too). BOTH friends-move-in (PR #1, merged) AND mental-strategy hints are LIVE on prod and dev. Branches deleted; only a stray locked worktree remains (.claude/worktrees/grade4-research, branch worktree-grade4-research, not mine; it doubles the vitest count to 100 files / 2339 tests; main alone is 51 files).
  **NEXT SESSION: COINS is built on branch feat/coins (levels 1-3) and waits for review/merge/release (see the 2026-12-22 COINS entry at the bottom and decisions.md).** After coins: release 3 (the world grows; plan in the 2026-11-2x entry below), later roads/vehicles and new friends (the 4th house stays vacant until a 4th friend exists).
  **Strategy hints (live):** add/sub levels 1-2 only (count on, doubles/near doubles, make 10, count up, down through 10) with a ten-frame (decisions.md). KEY FINDING: her levels are add 6 / sub 5 and pickLevel only steps one level down (adaptive.ts:48), so she NEVER sees them in normal play (only on a fresh profile or an edited save). The user said (2026-12-22) she rarely uses hints, so I recommended NOT reworking hints. Research (ACER, Maine, BC Grade 2 decomposing/friendly numbers/compensation) favours jump / make-the-next-ten strategies for 2-digit add/sub, but the evidence is about teaching, not hints. If revisited: make them PROBLEMS (e.g. 47 + 3 = ? then 50 + 5), not hints; compensation trap = adding instead of subtracting (65 - 2). Her grade mapping: add 6 / sub 5 ~ BC Grade 2; mult 4 (x3) / div 5 (x4) ~ Grade 3-4.
  The problem draws a bit smaller for every level 1-2 fact (ip15 answer cell 57->41px, ipad102-p-tab 77->70px): the implementer's call, never confirmed by the user. Frames do not fit on se-tab / 320px phones (known; those views already fail cell<38; the budget floor in e96b0a6 had no effect, flex-shrink:0 made frames cover the hint text).
  **User iPad checks still owed:** friends (prod): place a house -> move-in prompt, buttons tappable, friends wave in celebrations, Robo never on a friend, Reduce Motion = no movement. Strategy hints (fresh profile or save edited to add/sub level 1-2): ten-frame easy to count, wording reads well aloud, Robo clear, rotation keeps frames, digit boxes unchanged, Pass shows the answer.
  Parked minors (strategy hints): weak leak-check test; no per-branch boundary asserts (5+5, 5+6, 9+2, 9+9, 10-9, 11-2); no unit test that a frame clears after Next (Playwright covers it); red/green group colours are hard for colour-blind kids (blocks use the same two accents); frame()/twoFrames() duplicate flattening; make-10 branch assumes single-digit operands; frames have no aria label; FrameCell comment garbled; on 15-8 the second frame drops between hint 1 and 2. (5-5=0 count-up and exact-double wording were fixed.)
  Other ideas not started: gentler streak (a hint breaks the fire streak), even/odd + comparing to 100 (needs a tap-to-choose input), strategy PROBLEMS for Gr 2 (above).
- **(superseded 2026-12-15) MENTAL-STRATEGY HINTS were built on branch feat/strategy-hints (now merged and live).** Add/subtract
  levels 1-2 hints teach a strategy (count on, doubles / near doubles, make 10, count up, down through 10) with a ten-frame picture; levels 3+
  unchanged. Spec docs/superpowers/specs/2026-12-15-mental-strategy-hints-design.md, plan docs/superpowers/plans/2026-12-15-mental-strategy-hints.md,
  design notes in decisions.md. Unit tests + build green; layout check `STRATEGY_ONLY=1` (running.md item 13) passes on the four views (and RM=1).
  The check found two real problems, fixed: the frame cell CSS leaked a border onto every digit box, and the frames were 3.7px (ip15) / 13px
  (her iPad with tabs) because the column problem left them no room (now 17.8 / 21.9px; the problem is a bit smaller at levels 1-2 where height is tight).
  **Next: user reviews/merges and pushes to dev, then on HER iPAD (ipad102-p / -p-tab; her levels are past 2, so use a fresh profile or edit the
  save to addition/subtraction level 1-2):** (1) a ten-frame appears with the hints at add/sub levels 1-2 and is easy to count; (2) the wording
  reads well to her (out loud); (3) Robo stays clear of the problem, bubble and frames when he comes up with a hint; (4) the frames fit, both
  ways up, and stay when she rotates mid-hint; (5) with Reduce Motion on, nothing animates (the frame only changes between hints); (6) the
  digit boxes look as before (no border).
  Deferred minors (review ledger): the leak-check test (no hint before Pass gives the answer) is weak; no per-branch boundary asserts for
  5+5 / 5+6 / 9+2 / 9+9 / 10-9 / 11-2; (fixed in the fix wave: exact doubles at sum >= 11 now read "6 + 6 is a double: two groups of 6."); 5 - 5 = 0 shows 0 ring
  cells (an empty count-up); no unit test that the frame is cleared after Next (the Playwright flow checks it).
- **2026-12-14 (latest): FRIENDS MOVE IN is BUILT on branch feat/friends-move-in (local, NOT pushed, NOT merged).** Beep, Boom and Room move into her houses (she picks who, one house at a time) and wave beside them in the world celebrations. Spec docs/superpowers/specs/2026-12-14-friends-move-in-design.md. Unit tests + build green; layout check `FRIENDS_ONLY=1` (running.md item 12) and `WORLD_ONLY=1` pass on the four views. The check found Robo walking over Room in the walk/conga; fixed in spot.ts (decisions.md). **Next: user reviews/merges and pushes to dev, then on HER iPAD (spec's last section):** (1) place a house: the move-in follows; the dimmed world shows which house; (2) the three friend buttons are easy to tap and read; (3) a friend beside a house looks like her drawing at that size; a nearer house covers them correctly; (4) in a 20-star walk, the conga and a day celebration each friend waves in their own way, Robo is never on top of one; (5) with Reduce Motion on, nothing moves. Also: her real save has houses and no friends, so her next right answer after the update opens a move-in per vacant house (expected). Known, left: the celebration words can cover a friend (seen on ip15, 20-star walk: the words hide Room); the bright zone is the house's -30..30 box, its roof eave stroke pokes a few px past it.
- **2026-12-13 (latest): NUMBER SENSE (skip-counting + place value) is BUILT and LIVE ON DEV ONLY** (dev main = a5f17ff = branch feat/number-sense, 12 commits, 1097 tests; local main still 9faa6e5, prod untouched). Spec docs/superpowers/specs/2026-12-13-number-sense-design.md (approved), plan docs/superpowers/plans/2026-12-13-number-sense.md. Progress v12 (numbers.skip/place). **Next: user checks dev on her iPad (checklist in the 2026-12-13 entry below; ?numberShare=1 on dev shows them often), then merge feat/number-sense to main and push prod (ask first).** Left on purpose: skip-row answer-box count reveals digit count (no 2-box floor; user may want one); D tens-asked right answer never the smallest choice; a ladder at stage 3 with a clean window fades to 1/4 share; hundreds flat deferred (decisions.md). After that: item 3 (mental-strategy hints), coins = item 4, release 3 (world grows). Playwright chromium is in /tmp/claude-1000/pw (lost on restart; reinstall per running.md).
- **2026-12-13: NUMBER SENSE BUILT on branch feat/number-sense (local, NOT pushed, NOT merged).** 9 tasks done: skip-counting rows (A next, B gap, typed),
  place value (E blocks typed, D worth tapped), progress v12 (`numbers: {skip, place}`), hints, views, app wiring, dev `?numberShare`, layout check
  (shots.mjs NUMBERS_ONLY, running.md item 11). Unit tests, tsc, build and the layout flows green. Next: user reviews/merges and pushes to dev, then on HER iPAD check:
  (1) a five-slot row reads clearly (numbers and the blank boxes, both orientations); (2) D's three number buttons are easy to tap;
  (3) hints stop short (only Pass shows the answer); (4) her arithmetic levels unchanged (add 6, sub 5, mult 4, div 5 as of 2026-12-07);
  (5) the update keeps her progress v11 -> v12 (stars, days, world, shapes/blocks ladders); (6) the progress panel (long-press mute) shows the two new ladders.
  Then item 3 (mental-strategy hints), coins = item 4, release 3 (world grows).
- **2026-12-09: ITEM 2 BRAINSTORM IN PROGRESS (skip-counting + place value), nothing built, no spec written yet.** State: block problems and the progress panel are LIVE on dev + prod (main = c13cd72; local main = prod = dev). Her levels from the panel (2026-12-07): add 6, sub 5, mult 4, div 5; shapes add stage 2 / sub stage 1; blocks untouched (no results yet, check they appear); 700 stars, 9 days practised, 3 picks used. Visual companion running (port 56237 = $PUBLISH_PORT; screen .superpowers/brainstorm/43995-1796618735/content/item2-question-styles.html; restart with start-server.sh --project-dir /workspace --host 0.0.0.0 --url-host localhost if gone).
  - **User chose question styles A (type next number), B (fill the gap), D (tap: what is the 4 in 342 worth), E (blocks -> typed number). Skipped C (number-line hops) and F (build it, 60 + 8).**
  - **Proposed, awaiting her pick (Approach 1 recommended):** two small ladders scored apart from arithmetic, progress v12 (`numbers: {skip, place}`), ~1 in 6 of all problems (half each), both start at stage 1 with the usual 10-problem calibration. Skip: 1 = 5s/10s from 0 to 100 (A); 2 = 2s/5s/10s from any start, gap in the middle (B); 3 = backwards, 10s to 1000. Place value: 1 = E for 2-digit; 2 = D 2-digit; 3 = D 3-digit incl. 0 placeholder (305). Needs a hundreds flat in renderBlocks (draws tens + ones to 99 only). Alternatives offered: 2 = one combined ladder; 3 = fold into existing ladders (rejected: ties counting to arithmetic level).
  - **2026-12-13: place-value stage 3 = numbers only, no hundreds flat (user); BC findings + flat notes in decisions.md. Still awaiting approach pick (Approach 1 recommended).**
  - **2026-12-13 (later): Approach 1 chosen; SPEC WRITTEN (docs/superpowers/specs/2026-12-13-number-sense-design.md, uncommitted, DRAFT); builder check came back "nothing important left". Spec since amended (user asked): share fades to 1/4 once a ladder is mastered (stage 3, clean window), skip stage 3 adds counting by 100s, later-grades non-goal (BC Gr3-5 checked). Next: user reads and approves the spec -> writing-plans.**
  - **2026-12-13: spec APPROVED; PLAN WRITTEN docs/superpowers/plans/2026-12-13-number-sense.md (9 tasks, uncommitted; spec+plan are committed in Task 1). Next: user picks execution method (subagent-driven vs native), then build on branch feat/number-sense.**
  - **2026-12-13 (later): NUMBER SENSE BUILT on branch feat/number-sense (local, NOT pushed/merged; 12 commits, 1097 tests, tsc+build clean, numbers layout flow green on 4 views). Final review fixes done (69543be: D choices no longer answerable by size; question names the digit; asked-0 hint). Left on purpose: skip-row answer-box count reveals the answer's digit count (no 2-box floor like shapes); right answer in D tens-asked is never the smallest choice. Next: user decides merge/push (ask first), then the iPad check (see list above).**
  - (older) **Next:** user picks the approach (and OKs the hundreds flat) -> size the work (project: full spec docs/superpowers/specs/2026-12-XX-number-sense-design.md + builder check) -> user approves -> writing-plans. Then item 3 (mental-strategy hints), coins = item 4, release 3 (world grows) still pending. Open observation: most answer windows are 0.6 (maybe hint-heavy; scoring not checked).
- **2026-12-07: block problems LIVE on dev + prod (main = 7c52d2c). Built the hidden progress panel on branch feat/debug-panel (local, not pushed): long-press (2 s) on mute shows her levels (read-only) + "Copy progress" (full JSON); any other tap closes. Next: push to dev, user long-presses on her iPad and pastes the JSON; then brainstorm curriculum item 2 (skip-counting + place value), then 3 (mental-strategy hints), coins = 4.
- **2026-11-23 (later): final review done; its fix wave 2e1746f (no 0 in tap forms, wrong answers varied so the middle picture isn't a tell, no dim hint after a wrong tap) re-reviewed clean; BLOCKS_ONLY layout rerun passes. Ready for the user to merge/push and check on her iPad.**
- **2026-11-23: BLOCK PROBLEMS built on branch feat/block-problems (local, NOT pushed, NOT merged).** 7 tasks done (core, progress v11,
  session, hints, view, app wiring, layout check + notes). Spec docs/superpowers/specs/2026-11-23-block-problems-design.md; ledger
  .superpowers/sdd/2026-11-23-block-problems/ (git-ignored). Add/sub problems as base-ten blocks: blocks -> typed number, blocks -> tap
  one of three block pictures, number -> tap a picture; own 3-stage ladder per op; about 1 in 6 add/sub problems (1/4 of non-shapes).
  - Layout check: `BLOCKS_ONLY=1` flow in shots.mjs passes (running.md item 10); SHAPES_ONLY re-run unchanged. Layout fixes made in the
    browser: choices in three equal columns with all pictures at one scale fitting their buttons, question unit from the stage's room,
    '=' kept with its boxes on a wrap, a hinted-away picture only faded (wrong tap = red border). Robo's celebration now keeps playing
    when the next problem switches between pad and choices (it used to be cut off at the switch).
  - **To check on her iPad** (ipad102-p / -p-tab; dev server `?blockShare=1` to see them often): (1) the three choices fit side by side
    and are easy to tap; (2) Hint dims exactly one wrong picture and never the right one (it looks faded, not red); (3) a wrong tap is
    not punished beyond the answer not being clean (no level drop; try again); (4) her arithmetic levels are unchanged after block
    problems; (5) the update keeps her progress (v10 -> v11).
  - Next: user decides merge/push (ask first), then the iPad check.
- **2026-11-23: blank shapes CHECKED ON HER IPAD by the user: "looked reasonable". iPad check is done. Open: finish/verify the uncommitted shots.mjs subtraction flow edit; then pick release 3 (world grows) or a curriculum item.**
- **Blank shapes (missing-number problems) is BUILT on branch feat/blank-shapes (2026-11-22; local, not pushed, not merged). All 7 tasks done: types, progress v10, stage table, nextProblem/recordResult, hints, blank view + app wiring, layout check + notes.** Spec docs/superpowers/specs/2026-11-20-blank-shapes-design.md; plan docs/superpowers/plans/2026-11-20-blank-shapes.md; ledger .superpowers/sdd/2026-11-20-blank-shapes/progress.md (git-ignored).
  - What it is: about 1 in 3 add/sub problems put the blank elsewhere than after "=" (`6 + [ ] = 10`, `12 = 5 + [ ]`, `8 + 3 = [ ] + 5`). Own 3-stage shape ladder per op (1: sums to 10; 2: sums 11-18, both-sides at + only; 3: two-digit no carry), starts at stage 1 for everyone, capped by her arithmetic level. Shape problems score only the shape ladder. Progress v10 (key math-practice-progress-v10, v9 read once, never written). Own short hints that stop one step short.
  - To check on her iPad (ipad102-p and ipad102-p-tab, and landscape if she uses it): (1) a shape shows in each view and the sum stays on one line with the boxes in the blank, in all three stages (fresh ones start at stage 1, `6 + [ ] = 10`; to see stages 2-3 early use the dev server with ?shapeShare=1 and edit the saved progress); (2) the hints stop short: hint 1 and 2 never put the answer in, only Pass shows it; (3) her arithmetic levels are unchanged after a few shapes (a miss on a shape must not drop a level; shapes never level the arithmetic up); (4) the first update keeps her progress (v9 -> v10) and the welcome after an unlock has no shape.
  - Layout check (2026-11-22): full shots.mjs run (SEEDS=6, not the default 15) failed only the accepted se-tab `cell 31<38` (L1/L7/L8/L9 se-tab and -tip, robo-se-tab); the shapes flow (24 seeds x 3 stages, all 4 views, every shape of every stage drawn) passed. Addition only: subtraction blanks are not in the flow. See running.md item 9. Next: user decides to merge/push, then iPad check. Release 3 (world grows) is still un-started; the user has not said which comes first.
  - Research: docs/research/2026-11-19-bc-curriculum-gaps.md and 2026-11-20-bc-curriculum-recommendation.md (shapes = item 1; later items: skip-counting, place value, mental-strategy hints, coins, even/odd).
  - The user confirmed all my calls (1/3 share, 70/20/10, hints, no shape in the welcome).

- **2026-11-23 (later): the shapes Playwright flow (shots.mjs) now covers both ops (SHAPES_OP=+|-|both; see running.md item 9). In parallel: choosing the next work (release 3 the world grows, or a curriculum item: skip-counting, place value, mental-strategy hints, coins, even/odd; see docs/research/2026-11-20-bc-curriculum-recommendation.md). Local main is 1-2 docs commits ahead of prod/main and dev/main (not pushed).**
- **2026-11-23: blank shapes is LIVE on dev and prod (main = bbf8c1a on both; merged and pushed at the user's word). Blank is at least 2 boxes wide (closed the typed-sum edge). Subtraction blanks: the user tried them on 2026-11-23 and said they looked good (the Playwright flow still covers addition only). Next: her iPad check (wip notes above), then release 3 (the world grows) or the next curriculum item (skip-counting, place value, mental-strategy hints).**

## (earlier) release 3 resume notes, 2026-11-15 night
- **Release 3 brainstorm IN PROGRESS (2026-11-15): "the world grows". Next step: write the full design doc docs/superpowers/specs/2026-11-15-world-grows-design.md (project size), run the builder check (fresh subagent, brainstorming/builder-check-prompt.md), then the user approves it, then superpowers:writing-plans. Nothing built; the user has not yet answered my last message (list of my calls + "anything to change, or shall I write it up?").**
  - The user's decisions: (1) the world is an INCENTIVE for keeping up with the math, never a place to play: no free-look/map/visit mode; she is in the world only when a pick is owed (every 3 days practised) or a celebration plays ("I'm afraid if I let her play with the world too much, then the math falls away"). Anti-goal: the world becoming the reason to open the app. (2) Placing: option 1, place anywhere: the pick opens on the newest area and she can swipe back to older areas to place there. (3) Look: option A, peek and swipe: a faded sliver of the neighbouring area on each side + page dots, snapping one area at a time, no arrow buttons (mockup: .superpowers/brainstorm/247184-1794762813/content/world-areas-swipe.html; the visual companion server was on port 56237, restart with its start-server.sh --project-dir /workspace if gone).
  - My calls (proposed, not yet confirmed): draw the whole world as ONE wide SVG picture (areas side by side) and pan it with a CSS transform (items near an edge overhang into the next area, so per-area images would clip them; redrawing per swipe would stutter); swipe, peek and celebration pans are all the same slide (transform only; Reduce Motion fades). A new empty area opens when the newest has about 8 things; the next pick opens on it and Robo says something like "A new place!". Pick opens on the newest area, centred, dots show where she is. Behind the math = the area she last placed in, centred, blurred (as today). 20-star walk pans about one screen; the 100s conga and day streak may pan further, each under about 8 s including the slide. Keep the fixed 3x4 area shape (rotation never squashes the world). No new celebrations, picks timing unchanged.
  - Found in the code: WorldItem already has `area` (always 0 so far), no migration needed; the world is only ever drawn one area wide (worldFrame, sceneSvg, background, the pick's frame, moment.ts worldMomentPlace/chooseSpot all assume one area, 270 units wide). Pace: picks on days 1,4,7... fill area 1 (~8 things) around day 22, not day 40, so release 3 is needed within weeks of practice. Phones: not a concern (iPad only). Original spec: docs/superpowers/specs/2026-11-11-robos-world-design.md (section "A world that grows", lines ~44-50, 92-125, 140-170, 222-232).
- **Release 2.1 is merged to main and live on dev + prod (77fba7d). The user checked it on the iPad ("looks good") and said the pick's dim is fine: no change.** Next: release 3 (the world grows, swipe), then friends in houses, then roads/vehicles. The notes below about "not pushed" are history.
- **"Robo at the world's scale" (release 2.1) is BUILT on branch feat/robo-in-scale: local, NOT pushed, not merged.** Spec docs/superpowers/specs/2026-11-15-robo-in-scale-design.md, plan docs/superpowers/plans/2026-11-15-robo-in-scale.md (6 tasks, all done; layout check in shots.mjs, see running.md item 8). Next: the user reviews on the iPad, then merge to main and push dev (ask first).
- What to check on the iPad: (1) Robo's size beside a house door (he should be a bit shorter than the door); (2) a house nearer than his feet covering his legs (the front picture); (3) the sparkle burst round him on the 20-star walk, conga and lower day tiers; (4) the conga's path: it roams along the clearest lane and stays under 6 s; (5) the day-celebration words bubble stays on screen at the left edge.
- Built via subagent-driven dev; 836 tests, tsc clean. Late fixes: the words bubble is a twin clone in robo.wordsOverlay (z6, above the front picture, below » at z7) so houses never hide it; stay-scene words are capped to the room on the left (STAY_WORDS_WX in scenes.ts); the conga's sparkle ring is centred on the screen; fireworks shrink (hide under 0.5) rather than slide onto him. Not exercised in shots: a house actually covering his legs (chooseSpot keeps him clear; unit tests only). Full 10-min shots run was before the last two fixes (words twin, stay-words cap).
- Why: in world celebrations Robo was 34% of the screen tall (about 2x a house), so he walked over a house placed at the bottom ("Godzilla"). The user's rule: friends will live in the houses, so they must be smaller than a door.
- Decisions are in decisions.md (2026-11-15 Robo at the world's scale): door 28, Robo 24, roam only for the conga, no camera follow, front picture.
- The visual companion server may still be running (screens in .superpowers/brainstorm/, gitignored); restart with its start-server.sh --project-dir /workspace if not.

## (earlier, 2026-11-15, later) release 2 notes
- **Robo's world release 2 is LIVE on dev and prod (merged to main, pushed 2026-11-15; 794 tests, tsc clean).** Built on branch feat/robos-world-release-2. Spec
  docs/superpowers/specs/2026-11-15-robos-world-release-2-design.md, plan docs/superpowers/plans/2026-11-15-robos-world-release-2.md.
  Done: (1) one shared world frame (frame.ts worldFrame: the pick's fit above a fixed 176px strip + safe area) used by the pick,
  the blurred background and the celebrations. This FIXED a bug found 2026-11-15: behind the math the world was drawn 1.2x
  bigger than in the pick (own full-window fit), so placed things shifted and the keys covered them. (2) bg.focus(): a sharp twin
  picture fades in (opacity only). (3) src/ui/world/moment.ts: isWorldMoment (stars, conga, day; only with items), worldMomentPlace
  (lane 34% of the height, feet at world y 330, conga capped at 6 s via MomentPlace.maxMs). (4) app.ts playWorldMoment: 0.6 s after
  her answer the math slides away (0.5 s, by the viewport height), the scene plays, the math slides back; » (data-role=world-skip)
  is the only way out; a window resize ends it; a pick owed after the day celebration opens with the math snapped back under it.
  (5) shots.mjs world flow: frame parity + celebrations (stars, conga, day) on 4 views, passes; RM check below.
  Final review fixes (df73092): Robo is placed once the keys are back (he used to slide up from below the screen), taps/keys ignored
  400 ms after a celebration ends (a double-tap on » muted the app under Reduce Motion), slide by 110vh. Deferred minors: safeBottom probe
  is never removed; pick strip ~178px vs fixed 176px (phone, two-line words, unverified); » has no click/keyboard; install tip stays over
  the world; » slides the math back over 0.5 s, not instantly.
  **Next:** on-iPad checks: slide smoothness over
  the blurred world, the words bubble looks small next to the big Robo (not scaled), » not tapped by accident, the pick/background
  now matching, conga in the world. Then release 3 (the world grows).
- **Robo's world release 1 is LIVE on prod and dev** (`main` = 3f37ddb on both; branch `feat/robos-world` merged and
  deleted locally; a stale `prod/feat/robos-world` branch may still exist on the prod GitHub repo, harmless: only
  `main` deploys, delete with `git push prod --delete feat/robos-world` if wanted). 754 tests, tsc clean.
  Spec docs/superpowers/specs/2026-11-11-robos-world-design.md, plan docs/superpowers/plans/2026-11-14-robos-world-release-1.md.
  Code: src/core/world.ts (zones, depth, picksOwed/makeOffer/placeItem, cheer lines), progress v9 `world`
  ({items, picksUsed, offer}), src/ui/world/{scene,kinds,frame,pick,background}.ts + world.css, wired in src/ui/app.ts
  (fitCard, startPick). Layout check: `WORLD_ONLY=1 node shots.mjs` (running.md) passes (iPad, landscape iPad, phone).
- **Rules as shipped (changed after the first build, user's calls):** the first pick is on her 1st day practised, then
  one every 3 days (`picksOwed = ceil(practised / 3) - picksUsed`, PICK_EVERY = 3). The world starts with NO
  mountains (she adds them); only three soft hills (scenery). Zones: ground x 12-258 / y 102-360, lake x 30-240 /
  y 135-360, mountain x 40-230 / y 42-102 (snaps to the horizon). Sounds: Robo beep-boop when the pick opens
  (`sound.robo`), a soft pop on placing (`sound.pop`). The sky, ground and hills run to the screen's edges
  (`sceneExtent` in scene.ts; the hills repeat every 270 units); the 270x360 area stays in the middle at 3:4.
- **Open / next (user to decide):**
  1. The dim while placing is heavy and murky on the iPad (rgba(43,42,76,.55) over everything outside the zone):
     proposed a light, colour-keeping veil (20-25%) only outside the zone. No answer yet.
  2. RESOLVED (user, 2026-11-15): frame sizing seems OK after the edge-to-edge fixes; no tray change needed.
     (Old note:) The pick's world frame is fitted ABOVE the bottom strip (Robo, words, tray, ~190pt, 18% of the height), so it is
     ~650pt wide on the portrait iPad. Options offered: overlay the tray on the world (bigger frame, tray covers the
     nearest ground), a side tray in landscape, or both. No answer yet.
  3. Release 2 = celebrations into the world (slide-away, » skip, no pan); release 3 = the world grows (areas, swipe,
     pan; phones then crop/swipe instead of letterboxing; user is on the iPad only, phone layout isn't a concern).
     Then part 2 friends (Beep/Boom/Room in the first 3 houses), part 3 roads + vehicles (keep this order).
  4. Pace check: picks every 3 days fill the world ~1.7x faster than the 5-day plan release 3 was sized around.
  5. Deferred minors: pick has no click/focus/aria-modal handling (VoiceOver/Switch Control); placed x,y are raw
     floats; Playwright pick check's offer is random so the mountain path isn't covered; reopened pick says the
     current day count; no app-level rotation-while-open test; hills' 270-unit repeat shows on very wide screens.
- **On-iPad checks still open:** the pick on the answer that completes day 1, the dim readability, switching the
  choice before OK, OK cheers + the pop, the blurred world behind the math (same blur and card as the earlier test),
  Robo's hop over it, rotating while the pick is open, the hills reaching both edges.
- **Mockups:** .superpowers/brainstorm/1106-1794639231/content/ (horizon-variations, horizon-25,
  world-25-hills-placing; git-ignored, only copy) and docs/superpowers/mockups/2026-11-11-robos-world/.
- **Dev:** dev's `main` is now the same as prod's (the old throwaway blur spike was force-replaced). The spike's
  findings live in the design: blur baked into an SVG <img> (feGaussianBlur stdDeviation 2) on its own layer
  (`will-change: transform`), never a live CSS `filter: blur()` (it made Robo's hop stutter on her iPad).
- **Push access:** the sandbox's GitHub credential (jrstarke-agent) first got 403 on both dev and prod; the user
  granted access and "try again" worked. If a push 403s, ask the user to grant access or run the push with `!`.
  Don't use `pkill -f <pattern>` in a command whose own text contains the pattern (it killed the shell twice).
- **Shipped and live (prod and dev):** day streak (v7), celebration variety (a0eb55e), days-practised counter
  (progress v8, f757a77). Open on-iPad checks for celebrations: arms switch at the payoff; var() in keyframes on a
  mid-tower refit. Deferred minors were reported to the user (details in the git log / final messages).
- **New machine setup:**
  - node via asdf (`asdf plugin add nodejs && asdf install nodejs latest && asdf global nodejs latest`); if `node`
    isn't found, prefix commands with `PATH="$HOME/.asdf/shims:$PATH"`. Then `npm install`.
  - `GH_TOKEN` must be set for pushes (dev + prod remotes, HTTPS). Remotes: `dev` = jrstarke/math-practice-dev,
    `prod` = jrstarke/math-practice. Watch a deploy: `gh run watch <id> -R jrstarke/<repo> --exit-status`.
  - Mockup server (superpowers brainstorming visual companion): run its `start-server.sh` with
    `BRAINSTORM_PORT=$PUBLISH_PORT --project-dir /workspace --host 0.0.0.0 --url-host localhost --foreground` as a
    background job (it dies with its shell otherwise, and stops itself after a while idle). Always use it: see
    decisions.md 2026-11-13.
  - Tests, build, the Playwright layout check: running.md.
- **Next-step candidates** (details further down this file):
  1. Gentler streak — today a hint breaks the 🔥 streak; conflicts with "hints should feel good" (small).
  2. Short sets with a finish line ending in Robo's kick (reverses the "endless" decision; user's call).
  3. Unlockables earned by practice (light colours, ball, the friend joining) — thin evidence; no shop/coins.
  4. Soccer mini-game with Robo (big, later).
  5. Add/sub hints teaching BC Grade 2 mental strategies (bridging 10, tens-and-ones) instead of column carry/borrow.
  6. Next levels: division remainders (Grade 5), add/sub to 10 000 (Grade 4).
  7. Re-check the old iPad landscape overlap bug now that her iPad is on iPadOS 18.7.11 (was likely iPadOS 15).
  8. Open multiplication picture questions (tiny 968×5 blocks on SE, pictures smaller than room, faint .part.hl).
  9. Robo deferred minors: extra hop after a bounce surprise (robo-hop class never removed); glow stops pulsing after
     first flash (robo-flash outranks robo-pulse); moments can sit over the centred text line; held-back walk on a
     hinted answer leaves the bubble tail pointing at nothing ~1s; unused MomentPlace.spot/.viewportWidth;
     .problem-anchor/.picture-host always a stacking context now (transform).
- **Robo (done):** spec docs/superpowers/specs/2026-11-08-robo-companion-design.md, plan
  docs/superpowers/plans/2026-11-08-robo-companion.md. Code: src/core/robo.ts (what happens when),
  src/ui/robo/{drawing,layout,robo}.ts + robo.css, wired in src/ui/app.ts; beep-boop in sound.ts.
  Final review "With fixes" → 3 fixes (try-again words follow Robo; moments refit to the next problem's room; a
  rotation ends a moment). Dev-only preview: /robo-preview.html (+ ?moment=walk|walk-friend|high-five|kick|peek|
  surprise|wrong|right|up). Robo layout checks: ROBO_ONLY=1 / RM=1 node shots.mjs (running.md).
- **Screenshots** for the user/child: /workspace/robo-screenshots/ (git-excluded via .git/info/exclude):
  ipad-home-screen/, ipad-safari-tab/, animation-frames/, phone/, all-poses.png.
- **User's on-iPad checklist:** Robo beside the pad and not over anything; Hint → hops up beside the problem;
  red on wrong, off at next key; walk at the next multiple of 20 stars; rotate while Robo is up; Reduce Motion →
  fades; arms/legs swing from shoulders/hips; a walk shrinks to fit a taller column problem that follows a × one.
- Untracked /workspace/.DS_Store is from the host's Finder — leave it alone (not ours).
- Character art + guide in character/ (the child's; Robo + identical friend).
- **Key decisions (all in the spec):** light OFF while she works (the child's pick over yellow/green pulse), green =
  good, red = wrong until next key; Robo stands beside the pad on her iPad, hops up beside the problem to say hints
  (the existing hint bubble restyled), peeks in on small screens; walks every 20 stars (friend at 100), high five on
  level-up, kick on unlock, rare surprises; cooldown 4 problems, held-back walks play later. No progress change.
- **Her iPad is on iPadOS 18.7.11** (upgraded 2026-11-08; was 15). The Robo design kept iPadOS 15 limits (JS measuring),
  which still works.
- Mockups from brainstorming: .superpowers/brainstorm/346246-1794165648/content/ (hint-robo-v2.html, robo-light.html).
  The visual companion server needs node on PATH and BRAINSTORM_PORT=$PUBLISH_PORT, --host 0.0.0.0, run in background.
- Division: merged to main and deployed to dev + prod on 2026-11-04 (c74cc7b).

## Division notes (2026-11-02; merged + deployed 2026-11-04)
- **Branch:** `feat/division` (main checkout, no worktree). Holds: subtraction unlocks at addition 2 (9adb562),
  division spec/plan, and the 5 division tasks. Not merged — ask before merging/pushing.
- **Division (plan docs/superpowers/plans/2026-11-02-division.md, executed inline):** all 5 tasks done. ÷ module
  (src/core/operations/division.ts) mirrors mult levels; sharing hints with a "to share" pile (PictureState.pile);
  progress v6 (key math-practice-progress-v6, adds division + welcome); path.ts: division unlocks at mult 2, then climbs
  freely (the one-level-behind cap was built, then removed 2026-11-02 at the user's request), opWeight (1 + 0.25/level behind strongest still-learning op, cap 2,
  level 9 → 0.2, levels 1-2 → 1), 3-problem welcome after any unlock (persisted). 467 vitest (after cap removal), tsc clean.
  Playwright (`OP=÷` / default ×, fixture now v6 + welcome forces the op): only se-tab cell 31px fails, as before.
- **Final review (2026-11-02):** fresh reviewer said With fixes; fixed 0 ÷ 10 "undefined groups", 10 ÷ 1 answer leak, 0 ÷ 1 grammar, scoped empty-group CSS to division (commit after 4644e25). 479 tests.
  Deferred minors: layout check uses random seeds (add fixed 495÷5, 90÷10, 0÷10); no test for serving division after a mult slip.
- **Known:** division pictures on iPhone SE Safari tab are tiny (fit, hard to read) — same trade-off as mult.
- **Deployed (last seen 2026-10-25):** dev/main = 6dce415 (multiplication + update-on-resume + build label, old level
  order, progress v4). prod/main = 89d0e75 — a mid-fix-wave commit, lacks the L9 picture-fit fix, update-on-resume and
  build label. Suggested user push main to prod. Both are live with v4 saves → the v5 migration matters.
- **Open product questions (asked, unanswered):** tiny blocks for 968×5 on iPhone SE Safari tab (now level 8);
  2-digit level (now 7) pictures scaled smaller than room allows; 2-digit tally ones line is bare "18" vs 3-digit
  "40 ones = 40"; pale-yellow .part.hl highlight may be too subtle.
- **Curriculum findings (BC, curriculum.gov.bc.ca, reported to user):** add/sub levels map cleanly to Grades 1–3.
  Suggestions not yet acted on: unlock subtraction at addition 2 instead of 3 (BC teaches both from Grade 1);
  add/sub hints teach column carry/borrow but BC Grade 2 teaches mental strategies (bridging 10, decomposing into
  tens and ones, friendly numbers, compensating) — a possible hint redesign project; division is the natural next
  operation (BC Grade 3 concepts, Grade 4 2–3-digit ÷ 1-digit, Grade 5 remainders); add/sub ceiling is 3-digit
  (Grade 4 goes to 10 000). Grades 6–8 add decimals, fractions, integers, ratios/percents, equations — out of scope.
- **Network:** curriculum.gov.bc.ca + www2.gov.bc.ca now in allowed-domains (commits 3b2e886, 55eea89). Global
  CLAUDE.md now says temporary grants use `docker exec --user root <container-id> allow-domain <domain>` (handles
  rotating CDN IPs) — use that instead of the old ipset loop. Chromium + playwright in /tmp/claude-1000/pw (lost on restart).
- **Shell quirk:** PATH lost asdf shims mid-session — prefix commands with PATH="$HOME/.asdf/shims:$PATH".

## Multiplication reorder (branch feat/mult-reorder, 2026-10-25)
- Levels now 7 = 2-digit × 2–5, 8 = 3-digit × 2–5, 9 = facts 6–9 (BC: multi-digit × 1-digit is Grade 4, 6–9 fact
  fluency Grade 5). Progress v5 (key math-practice-progress-v5): v4 mult level 7→7, 8→7, 9→8, moved levels clear
  their window; v4 key never written. 345 tests, Playwright only se-tab (cell now 31px since the build label).
- Deployed state seen 2026-10-25: dev/main = 6dce415, prod/main = 89d0e75 (mid fix-wave commit, lacks L9-fit fix,
  update-on-resume, build label) — told user.
- Shell PATH lost asdf shims mid-session: prefix commands with PATH="$HOME/.asdf/shims:$PATH".

## Multiplication — MERGED to main 2026-10-25 (HEAD 741e566); user pushed to dev and prod afterwards
- Also added (741e566): service worker update check on visibilitychange (home-screen iPad apps resume rather than
  relaunch), and a small build-time label "YYYY-MM-DD HH:MM UTC" under the mute button (__APP_VERSION__ via vite define).
  Branch + worktree + SDD workspace deleted.
- Spec docs/superpowers/specs/2026-10-25-multiplication-design.md, plan docs/superpowers/plans/2026-10-25-multiplication.md.
  All 6 tasks done + task-reviewed; final whole-branch review (With fixes) → one fix wave → scoped re-review clean.
  325 tests, tsc clean, Playwright: only the accepted se-tab 34px-cell exception at every level.
- Progress v4 key math-practice-progress-v4 (chain v4→v3→v2→v1); multiplication unlocks at addition 6 + subtraction 5.
- Rulings (reported to user): level-6 ×3/×4 use the level-4/5 strategies (spec over plan); dashed group circles +
  same-size outlines; hint highlighting added; add/sub import ../entry for MAX_ANSWER (no cycle); (10,0) → 10 groups
  accepted; level-9 zero-tens gives 3 steps; level-6 ×1 picture shows the answer-sized group (the spec's choice);
  last-resort block unit floor down to 1.5px (L9 968×5 on iPhone SE Safari tab renders at 2px — fits, hard to read).
- Open product questions for user: tiny L9 blocks on SE; L8 pictures scaled smaller than the room allows;
  L8 tally ones line is bare "18" vs L9 "40 ones = 40"; .part.hl highlight is subtle pale yellow.
- Deferred minors (left): dead answerColumns import in levels.ts; magic constants in fitPicture; --picture-budget
  hard-codes cell*1.84; picture rebuilt per keypress; shots.mjs ATTEMPT_CAP log off-by-one.
- Playwright: cdn.playwright.dev + storage.googleapis.com rotate IPs; install Chromium right after container start
  (worked first try 2026-10-25 after restart).

## Status
- On main. 179 tests pass. Running total + learning path merged. Two Pages sites (see running.md).
- Specs/plans: docs/superpowers/specs/*, docs/superpowers/plans/*.

## Merged (2026-10-24)
- feat/math-practice fast-forwarded into master (HEAD 4d9b6a5), then master renamed to main; branch + .superpowers/sdd ledger deleted. No git remote yet.
- Next ideas: GitHub Pages deploy (needs remote + Vite base path; decided 2026-10-25: no transfer, she starts fresh on the new domain), then multiplication (brainstorm started: times tables vs multi-digit undecided).

## Running total (branch feat/running-total, 2026-10-25)
- Spec docs/superpowers/specs/2026-10-25-running-total-design.md, plan docs/superpowers/plans/2026-10-25-running-total.md. Done + reviewed, 160 tests.
- Progress is now v2 under localStorage key `math-practice-progress-v2`; v1 key `math-practice-progress` is read once to migrate (total = bestStreak) and never written. Rolling back to an older build is safe: it reads the untouched v1 key (losing only progress made since the upgrade).
- dist/ (ngrok) still serves the pre-total build until someone runs `npm run build` on main.

## Learning path (branch feat/learning-path, 2026-10-25)
- Spec/plan: docs/superpowers/{specs,plans}/2026-10-25-learning-path*. Done + reviewed (no Critical/Important), 179 tests.
- Progress v3 under key `math-practice-progress-v3` (+ `unlocked`); load chain v3 → v2 key → v1 key; old keys never written.
- Rules in src/core/path.ts: subtraction unlocks at addition ≥3 (permanent); all ops start level 1; level-9 op gets 1/5 share.
- Deferred minors: unlock note persists through Hint/Pass; pass() ignores unlocks; no app-level v2-upgrade test.
- NEXT: multiplication project (full design + builder check). Decisions so far: written mult, BC curriculum, breaking apart,
  levels ×2, ×10, ×5, ×3, ×4, mixed, 6–9 (split 5+rest), 2d×1d, 3d×1d; hints = nudges along one strategy, last hint stops
  one step short, Pass shows all; picture = groups of base-ten blocks (appears on Hint); horizontal equation layout;
  approach A (one module per operation); unlock at addition 6 + subtraction 5.

## Device testing
- $PUBLISH_PORT is set on newer container runs (was 64181). ngrok tunnel stopped 2026-10-25 (she moves to math-practice.jamiestarke.com). Steps to restart it are in running.md.

## Final-review fixes (done)
- #2 double-tap Next→Pass + #3 iOS audio unlock: 9f29593. #1 iPhone SE overflow + #4 iPhone landscape: dde6403.
- New bug found in browser + fixed (dde6403): empty answer row had 0 height → answer boxes invisible until first digit.
- Layout approach: `.problem-area` is a size container (in `@supports`); `--cell` = min(84px, 100cqw/5.8,
  (100cqh − bubble-room − 22px)/3.46). Bubble is absolute, anchored above `.problem-anchor`, grows upward.
  Compact rules `@media (max-height: 760px)`; phone landscape `@media (orientation: landscape) and (max-height: 500px)`.

## Rulings I made (all reported to user)
- nav dep optional (defaults to navigator); vitest globals; extra scratch-overwrite test (432 − 178);
  ghost digits in sibling overlay; test `setup` in src/ui/testUtil.ts from Task 8.
- Pass reveals next step immediately then every 1.5 s; Pass clears typed answer.
- 400 ms guard on Hint/Pass after Next (not `click` — click doesn't stop a deliberate double-tap).
- Hint bubble overlays above problem, grows upward → long hints may briefly cover streak/mute on phones.
- Borrow-across-zero hint split into 2 steps (scratch shows 10, then 9); longest hint 145→95 chars.
- Install tip floats over number pad on ≤760px tall (incl. iPad landscape in Safari) or ≤600px wide screens.
- iPhone SE in Safari tab accepted at 34px cells (51px installed). shots.mjs exits 1 for se-tab only (38px floor).
  Offered alternative if user wants bigger: make the always-reserved message row an overlay (~+9px/cell).

## Deferred minors (reported to user)
- Streak 🔥 resets only at problem end (spec §6: on wrong submit/hint).
- Keyboard: Enter does nothing in `passed`; no hint key; e.repeat unfiltered.
- Final-carry hint says "carries to the hundreds" with no following step.
- Grid widens while typing a long answer (problemView cols includes answer length).
- Hint/Pass look enabled while inert (correct/passing).
- Faded wrong answer overlaps ghost digits after hint.

## Needs real-device check (Chromium can't verify)
- Whether pointerup counts as user activation for audio on iOS WebKit.
- Real safe-area insets in landscape (only simulated with forced padding).
- Pre-iOS 16 (no container queries) falls back to old sizing → may still overflow.

## Visual check tooling
- Scripts in `.context/playwright/` (shots.mjs = 13 viewports × seeds × all hint/pass states, overlap/size asserts;
  hintlen.ts = longest hint finder via `npx vite-node`). See running.md for how to run.
- Playwright pkg lives in scratch /tmp/claude-1000/pw (gone after restart → `npm i playwright` there).
- Only full Chromium (`~/.cache/ms-playwright/chromium-1248`) downloaded; headless-shell + ffmpeg failed
  → scripts use `chromium.launch({ channel: 'chromium' })`. Chromium system libs are present now.

## iPad landscape overlap (reported 2026-10-24, ON HOLD — user upgrading iPadOS 15 → 16+)
- Screenshot (IMG_0580.PNG, since deleted): Safari, landscape,
  2160x1620 px (≈1080x810 CSS, 10.2" iPad), tab bar. Layout is STACKED (column, controls max-width 460) instead of
  side-by-side; install tip in-flow at top (so max-height:760 rule didn't match either); cells at 84px fallback
  → answer row sits under Hint/Pass.
- Chromium at 1024x665/1080x740 etc. lays out side-by-side and passes — can't reproduce.
- iOS 15 lacks container queries (16+), so the cell-size fallback explains the oversized problem; it does NOT
  obviously explain why the landscape/max-height media queries didn't match. Re-test after upgrade; if still
  broken, investigate the media-query mismatch (maybe show innerWidth/innerHeight on device).

- 2026-11-04: feat/division merged to main (ff, c74cc7b) and pushed to dev and prod. Branch deleted. 467 tests, tsc clean.

## Engagement ideas (researched 2026-11-08, nothing decided yet)
Daughter wants it more fun, "like Duolingo math"; she made a character, Robo (character/robot-character.md + SVGs: stand,
walk, kick, two robots). Ideas offered, in recommended order: 1) Robo as an on-screen companion that reacts (light
green/red, speech bubble, says the hints, points at buttons); 2) short sets with a finish line, ending in Robo's soccer
kick (reverses v1 non-goal "fixed-length rounds"); 3) Robo moments for level-ups/unlocks/star milestones; 4) unlockables
earned through practice (light colours, balls, a robot friend from robots.svg); 5) gentler streak (hints currently
break it); 6) bigger later: soccer mini-game. Cautions: reward the maths not time spent, no shop/currency, no guilt or
loss pressure, never punish hint use. Character research is the strongest evidence; customization evidence is thin.
- 2026-11-08: Robo companion design drafted (docs/superpowers/specs/2026-11-08-robo-companion-design.md), awaiting user approval.
  Her iPad is STILL on iPadOS 15 (upgrade failed; user handling separately) → no container queries; Robo measures in JS.
- 2026-12-13: number sense pushed to dev main (a5f17ff, branch feat/number-sense; prod/local main not updated). Next: user iPad check, then merge+push prod.

## 2026-12-13 (latest): number sense MERGED to main and LIVE on prod + dev (main = a3b9a44 on both; fast-forward, 1097 tests, build clean). Branch feat/number-sense kept locally. Next: iPad check of the new problems (progress v11 -> v12 keeps her levels), then item 3 (mental-strategy hints), coins, release 3.

- **2026-12-22 COINS:** built on branch feat/coins (levels 1-3; see decisions.md), pending the high-effort code review and the user's OK to merge/release. Future levels are under "Future levels" in the design.

## Coins (2026-12-22): built on `feat/coins` (head 2648027), reviewed, awaiting merge decision
Levels 1–3 done, 1230 tests. Whole-branch review: 0 critical, 2 important (both fixed). Deferred minors: no feedback at the 20-coin cap; table coins under 44px at 9+; aria labels ("penny, 1 cents"); "take off the biggest coin" can undershoot; unreachable count fallback. Not merged or pushed. Before a PR: code-review at high.

## Her state (user pasted 2026-12-24, v13 save)
add 6, sub 5, mult 5, div 6 (all calibrated), streak 33 (best 206), 850 stars, 5 picks used, world: 1 house, tree, 2 lakes, bush (no friends yet). shapes add 1 / sub 2; blocks add 2 (calibrating) / sub 1; numbers skip 1 / place 1 (both still calibrating). **money: level 2, empty window, calibrationLeft 10 = she has not scored a coin problem yet.** Day record says 2026-12-14, 1 day practised.

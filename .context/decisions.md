# Decisions

- 2026-10-24: Math practice PWA for kids 7–9 (add/sub, positive only). Full design in
  docs/superpowers/specs/2026-10-24-math-practice-design.md. Key choices: vanilla TS + Vite PWA,
  vertical layout, left-to-right entry right-aligned, custom number pad, optional scratch boxes,
  unlimited tries + tap-only column hints + Pass, invisible timing, separate 9-level ladders per op,
  endless mode w/ streak, synthesized Web Audio sounds + mute, single user, localStorage, no parent view.
- 2026-10-24 (final review fixes): hint bubble floats above the problem (never resizes it); problem sized by container
  query to the space left; borrow-across-zero hint split into 2 steps; 400ms Hint/Pass guard after Next;
  audio unlock retried on every gesture. Details + all rulings in wip.md.
- 2026-10-25: Hosting = GitHub Pages on math-practice.jamiestarke.com (prod) + math-practice-dev.jamiestarke.com (dev),
  separate repos, user pushes manually. No progress transfer from the ngrok origin — user accepted she starts fresh
  on the new domain. Progress v2 lives under localStorage key math-practice-progress-v2 (v1 key read-only).
- 2026-10-25: Multiplication levels reordered to match BC (7 = 2-digit × 2–5, 8 = 3-digit × 2–5, 9 = facts 6–9);
  2-digit × 6–9 dropped (user OK). Progress v5 remaps saved levels. Curriculum notes: add/sub hints teach column
  carry/borrow while BC Grade 2 teaches mental strategies (bridging 10, decomposing) — possible future project.
- 2026-11-02: Division designed (docs/superpowers/specs/2026-11-01-division-design.md, on branch feat/sub-unlock-2,
  awaiting user approval): mirrors the 9 mult levels, no remainders, unlocks at mult 2 and stays one level behind
  mult (cap lifts to 9 at mult 9; slips never take levels away), sharing picture with a "to share" pile, progress v6.
  Also new mix rule for all ops: weight 1 + 0.25/level behind strongest still-learning op (cap 2), level 9 = 0.2,
  new op weight 1 at levels 1-2, division gap vs its cap, 3-problem welcome after any unlock (persisted).
  Subtraction now unlocks at addition 2 (commit 9adb562, same branch).
- 2026-11-02: Division "one level behind multiplication" cap REMOVED (user): multiplication still comes first via the
  unlock at mult 2, but after that division climbs freely — if division comes easier, advancing it helps multiplication
  (fact families), and the practise-what's-behind mix boosts multiplication when it lags. Cap code recoverable from 9f4f80d.
- 2026-11-08: Robo companion built (spec docs/superpowers/specs/2026-11-08-robo-companion-design.md). Her iPad is now
  iPadOS 18.7.11 (was 15), so Safari-15 limits no longer bind new work; Robo's JS layout measuring stays. Robo moments
  shrink to fit the room under the problem (min 56px), peek at the stage's bottom-left on small screens, and end on a
  rotation.
- 2026-11-13: Always use the visual companion (browser mockups) when brainstorming — start it without asking (user:
  "always :)"). Show mockups beside any playback of something she'll look at.
- 2026-11-14: Robo's world horizon = about a third down (y=120 of 360), more ground (user: "more ground"); sketch mockups used 42%. In spec (commit 993f1ed). Tune by eye on a mockup in release 1.
- 2026-11-14 (later): horizon changed again to 25% down (y=90 of 360; user: "the 25 to give more space to play"); small mountains plus a few smaller scenery-only hills in front; a one-zone kind dims the rest while placing (mountain = horizon band, tree/bush/house = ground, lake = open ground); she can switch among the three offered picks before OK; blur numbers (stdDeviation 2, card 92%, veil 15%) written into the spec. Mockup: .superpowers/brainstorm/1106-1794639231/content/world-25-hills-placing.html.
- 2026-11-14 (release 1 build): the pick is an overlay over the whole app; its world frame is fitted (fitFrame) in the
  space above the bottom strip (Robo, words, tray), so the tray never covers ground she can place on. The card behind
  the math hugs the problem and its picture (padded), out of flow, measured in app.ts (fitCard) — it never changes the
  layout. The pick draws its own small Robo figure for the prompt and cheer; the real Robo is hidden while it is open
  (and pad, keys, Hint, Pass, mute are inert). On screens narrower than 3:4 (phones) the whole area is letterboxed
  (fitted to the width, flat sky/ground continuing) instead of cropped, so every spot stays visible until release 3's
  swipe. A pick waiting on a moment opens when the moment ends; Hint or Pass never opens it (the next right answer does).
- 2026-11-14 (after release 1): picks come every 3 days practised (was 5; user), so the world and her first pick appear on her 3rd practised day (PICK_EVERY in src/core/world.ts). Sounds built: Robo's beep-boop when the pick opens, a soft pop (sound.pop) when she places something. Phone layout is not a concern (she is fully on the iPad).
- 2026-11-14 (later): the first pick is on day 1, then every 3 days practised (days 1, 4, 7, ...): picksOwed = ceil(practised / 3) - picksUsed (user: "unlock robo's world now, first item on day 1"). The prompt reads "1 day of math!" on day 1.
- 2026-11-14/15 (world polish, all user calls): the world starts with no mountains (she adds them) and only three soft hills; ground zone x 12-258, lake x 30-240 ("closer to the edge"; heights unchanged); the hills sit inside the 270-wide area and repeat so the sky/ground/hills run to the screen's edges (sceneExtent). Release 1 merged to main and live on dev + prod (3f37ddb). Still open: lighter dim, bigger frame vs the bottom tray strip.

## 2026-11-15 Robo's world release 2
- **One world frame (the pick's), not the full window.** The blurred background and the pick fitted the world separately (1.2x
  apart on her iPad). User chose option 1 over a full-window frame with the tray overlaid (that would hide the lowest ~18% of
  the ground in the pick). The world is ~670pt wide on her 810pt iPad; sky/ground/hills still run to the edges.
- **Celebrations scale the existing scenes** (user agreed), not redrawn world versions. Robo's lane is 34% of the screen height.
- **Slide:** problem + top bar up, keys down (user: down), by the viewport height; 0.6 s delay so she sees her tick; » top right,
  the only way to skip; a pick owed after the day celebration opens right after it (math snapped back under it).
- **Conga cap:** 6 s in the world (faster than the strip's walk) to keep the whole thing under ~8 s.

## 2026-11-15 Robo at the world's scale (release 2.1, branch feat/robo-in-scale)
- **House door redrawn to 28 world units, Robo 24 x depthScale** (HOUSE_DOOR_H / ROBO_WORLD_H in src/core/world.ts): Robo is always a bit shorter than a door, because friends will live in the houses (user's rule). User chose option B "roomier houses" from the mockups.
- **Robo roams only for the conga** (it takes the clearest lane, chooseLaneY); stars and day stand him in the emptiest patch (chooseSpot). No camera follow: the world stays still and only Robo moves.
- **Front picture instead of splitting the background:** items nearer than his feet are drawn again in a transparent picture laid exactly over the sharp world (src/ui/world/front.ts), so a house in front can cover his legs without redrawing or splitting the background.
- Sparkles for stars, conga and the lower day tiers; the 10+ day fireworks stay screen-sized but shrink to fit the sky over him, no sparkles on that tier.
- Robots never draw under 20px (MIN_ROBOT_H): on a phone in landscape (852x393) Robo is floored at 20px and is no longer smaller than the door there (accepted ruling).

## 2026-11-15 Release 3 (the world grows), brainstorm decisions (user)
- The world is an incentive for math, not a toy: no free-explore mode; she is in it only for a pick or a celebration.
- Placing anywhere: the pick opens on the newest area; she can swipe back to older areas to place (option 1).
- Look: peek and swipe (option A): faded sliver of the neighbouring area on each side, page dots, snap one area at a time, no arrow buttons.
- Still my proposals, awaiting the user's okay: one wide SVG panned by transform; "A new place!" on the first pick in a new area; pan lengths; fixed 3x4 area shape. See wip.md RESUME HERE.

## 2026-11-19/20 BC curriculum gaps and blank shapes
- Curriculum research done (docs/research/2026-11-19-bc-curriculum-gaps.md, 2026-11-20-bc-curriculum-recommendation.md); first recommended addition = missing-number "blank shapes" (builds the "=" as "same as" reading; BC Grade 2 `6 + n = 10`, Grade 3 unknown at start/middle/end).
- Shapes are NOT a new operation or unlock: they live on add/sub, on their own 3-stage ladder per op (user chose the stages and the level placement).
- User rule: every new style of problem starts at ITS OWN bottom for everyone and calibrates before reaching the level she has earned elsewhere (readiness for a shape is not arithmetic skill). Rejected: shapes tied to her arithmetic level (a miss would cost a level; a child past level 4 would never see a blank).
- My calls, CONFIRMED by the user 2026-11-22 (design approved, build to start): SHAPE_SHARE = 1/3; stage mix 70% current / 20% below / 10% above (never past the cap); shape scores only the shape ladder; no shape in the 3-problem welcome; hints stop one step short (only Pass shows the answer); no blanks for x, div, carry/borrow or 3-digit.
- Progress v10 (math-practice-progress-v10) adds the two shape ladders; v9 key read once, never written (rollback-safe).
- Specs/plan: docs/superpowers/specs/2026-11-20-blank-shapes-design.md, docs/superpowers/plans/2026-11-20-blank-shapes.md (commit fb43654).
- Stage table (src/core/shapeTables.ts): stage 1 = sums to 10, `a + [ ] = r` / `a - [ ] = r` only (numbers from arithmetic level 1); stage 2 = sums 11-18 (level 2), + gets `[ ] + b = r`, `r = a + [ ]` and the balance `a + b = [ ] + c`, - gets the first two; stage 3 = two-digit, no carry/borrow (levels 3-4), `a + [ ] = r` and `[ ] + b = r`. A stage never exceeds the op's arithmetic level nor 3 (stageCap).
- How a new style of problem is added (the rule, as done for shapes): it gets its OWN ladder starting at the bottom for everyone and scoring separately: a new `OpState` per op inside `Progress` (`shapes: Record<ShapeKey, OpState>`, initialOpState(): level 1, calibrationLeft 10), a storage migration to the next version (v9 -> v10: the new key is written, the old one is read once and never written, so a rollback still has her arithmetic), and recordResult routes the result to the new ladder only (the arithmetic level never moves on a shape). Next styles (skip-counting, place value, coins, even/odd) should follow the same pattern.
- Layout check for shapes (2026-11-22): shots.mjs forces `?shapeShare=1` in its own flow and `?shapeShare=0` everywhere else; shapes need the dev-only URL value because the default share is 1/3 and a check can't wait for a blank.

- 2026-11-22 (blank shapes final review): typing is limited to the blank's box count (maxAnswerLength = answerColumns for shapes), so a longer wrong entry can no longer hide leading digits. KNOWN EDGE, CLOSED 2026-11-23 by "the blank is at least two boxes wide" (BLANK_MIN_BOXES = 2 in levels.ts, user: "make the blank wider, so it could support up to 10"; a typed 10 now shows and is wrong; box count no longer reveals digit count) — original note: when the sum starts with the answer's digit(s), e.g. `9 + [] = 10`, typing the sum 10 is cut to 1 and counts as right. Closing it needs display and limit separated (let the entry run to sum length, wrong at submit).

## 2026-11-23 Block problems (branch feat/block-problems)
- Add/sub problems drawn as base-ten blocks in three forms: blocks -> typed number (blocks-number), blocks -> tap one of three block
  pictures (blocks-blocks), number -> tap a picture (number-blocks). Own 3-stage ladder per op (progress v11 `blocks`), like shapes.
- **A tap is the answer** at once (no ✓). A wrong tap: that picture turns red-bordered, faded and disabled; "try again"; it only costs
  the clean score (not-clean), nothing else.
- **Exactly one dim hint** on the tap forms (a second would leave only the answer); it never dims the right picture nor one she has
  already ruled out. A dimmed picture is only faded (opacity), not red: it is help, not an error (layout check asserts it).
- **Shares: shapes first at 1/3 of add/sub, then blocks at 1/4 of the rest** (about 1 in 6 of all add/sub); no blocks in the welcome.
- Choices: three equal columns (minmax(0, 1fr)); all three pictures drawn at one scale, the widest just fitting its button
  (renderChoices sets --span, the widest picture in units; .choice is an inline-size container, unit = min(12px, 100cqw / span)).
  The question's unit follows .problem-area (cqw/cqh), 6-15px.
- A celebration from a right answer keeps playing when the next problem switches between the pad and the choices (that resize is not a
  rotation): measureRobo(keepMoment) in showNext; it still ends if Robo's mode (stand/peek) changes with it.
- 2026-12-07: Hidden progress panel: long-press (2 s) on mute shows her levels read-only + "Copy progress" (full JSON); no reset/edit. Added because the app showed no levels and dev/prod storage are separate origins. A hold puts the mute toggle back.
- 2026-12-09: Item 2 (skip-counting + place value) question styles chosen by user: A, B, D, E (not C number line, not F expanded form). Ladder structure pending (Approach 1 recommended: two ladders, progress v12). See wip.md.
- 2026-12-13: Item 2 place-value stage 3 (3-digit, 0 placeholder) = NUMBERS ONLY (tap "what is the 0 in 305 worth?"), no hundreds flat in the first build (user: "option 2"). BC check (curriculum.gov.bc.ca Grade 2 + 3 core pages): BC requires the concepts (Gr2: 10s and 1s, "the 4 in 49 is worth 40", decomposing 2-digit; Gr3: 100s/10s/1s to 1000, digit value, 0 placeholder e.g. 408) but names NO base-ten blocks or hundreds flats; Gr2 materials named are only "concrete materials, drawing pictures", open number line, hundred chart, ten-frames (possible later hint idea). Blocks are our choice.
- HUNDREDS FLAT, if we add it later: standard = gridded 10x10 square, same cell size as rods/cubes (flat = 10 rods wide, rod = 10 cubes tall); an ungridded square can't be counted so grid is better. Cost: 3 flats = 30 rod-widths, too wide for the three side-by-side tap choices at the current cell size (renderChoices fits all pictures to one scale), and units in 305 shrink to grid-line size. Needs its own smaller cell rule for pictures with hundreds, in renderBlocks (draws tens + ones to 99 only) plus layout-check updates. Could mock up a 305 picture + 3 choices in the visual companion first.
- 2026-12-13: Number sense BUILT (feat/number-sense; spec docs/superpowers/specs/2026-12-13-number-sense-design.md, plan docs/superpowers/plans/2026-12-13-number-sense.md):
  - Two ladders `numbers.skip` / `numbers.place` (progress v12), scored apart from arithmetic: a sense result never moves an arithmetic level, never unlocks, never changes the welcome. 1 in 6 of all problems (NUMBER_SHARE), half each, none while a welcome is pending.
  - **Fade:** a ladder at stage 3 with a full clean window (5 results, mean >= 0.8) is drawn a quarter as often (SENSE_MASTERED_FACTOR = 0.25; ~1 in 48 instead of 1 in 12); the freed share goes back to ordinary problems. Review, never gone.
  - **Placeholder op:** a sense problem is `{ op: '+', a: 0, b: 0, level: 0, sense }`; `op`/`a`/`b`/`level` are placeholders that no code may read for it (every site routes on `p.sense` first). Chosen over making `op` optional, which would have touched every op switch.
  - **D hint order: text, then one dim** ("The 4 is in the tens place..." then "It is not 400." dims one wrong button); no dim after a wrong tap (a dim already shown stays); only Pass shows the answer.
  - Layout (Task 9): the skip row's font is the cell size shrunk so the row's width in em (`--units`, from its digits and boxes, set by senseProblemView) fits .problem-area, like .blank-line; slots are content-wide (not equal columns), 0.5em apart; answer boxes keep a 38px-tall / 22px-wide floor (a phone's 1000-row drops the font to ~25px). D keeps "In 445," together so a wrapped line never starts with the comma; its digits sit tight so 445 reads as one number.
- 2026-12-14: Friends move in (branch feat/friends-move-in; spec docs/superpowers/specs/2026-12-14-friends-move-in-design.md):
  - **A friend lives on the house item** (`WorldItem.friend?`, only on a house, each name once); vacant house, homeless friend and "a move-in
    is owed" are derived from the saved items. No new state, no progress version bump (stays v12): old saves load untouched and get
    their move-ins on the next right answer.
  - **The move-in rides the pick machinery** in app.ts (pickOwed also covers nextMoveIn; owed / held back behind a celebration / never under a
    Hint or after a Pass; a pick owed together with a move-in comes first; a just-placed house gets its prompt right after the pick's cheer).
    The prompt is the pick's overlay again (shared world stage), dimmed to one house.
  - **Friends are drawn inside the scene SVG** (sorted by depth for free), standing; they wave only in the sharp picture during a world
    celebration; never in the blurred world behind the math; Reduce Motion: still.
  - **The front picture (nearer-than-Robo redraw) does NOT include friends**, so Robo is drawn over any friend whose box he shares. Hence
    (fixed 2026-12-14 after the layout check caught Robo's head over Room's legs on all four views): chooseLaneY and chooseSpot reject any
    depth where Robo's box (y - robotUnits(y)..y) shares a height with a friend's (+1 unit), because the conga and the 20-star walk cross
    the whole screen at that depth. Worlds with no friends keep the same lane/spot (pinned by a test). If no clear depth exists (friends
    spread over every band), the least-bad one is used and he may still cross one.
- 2026-12-15: Mental-strategy hints (branch feat/strategy-hints; spec docs/superpowers/specs/2026-12-15-mental-strategy-hints-design.md,
  plan docs/superpowers/plans/2026-12-15-mental-strategy-hints.md):
  - **Only add/subtract levels 1-2, plain facts** (no shape/block form/sense): `additionModule.solve` / `subtractionModule.solve` call
    `solveStrategy` (src/core/operations/strategyHints.ts) when `p.level <= 2`. Levels 3+ keep their column carry/borrow hints unchanged;
    shapes, blocks and number sense keep their own hints. No new problems, no ladder or progress change (stays v12).
  - **The rules** (user-approved): add sum <= 10: count on from the bigger number; a = b says "a double". Add 11-18: |a - b| <= 1 is a
    double / near double (6 + 7 = 6 + 6, then 1 more); everything else makes 10 by topping up the bigger addend with the smaller (8 + 5: 2
    make 10, 3 left). Subtract a <= 10: count up ("what do I add to b to get a?"). Subtract 11-18: down through 10 (13 - 6: take 3 to get
    to 10, then 3 more). The problem's a/b order is kept in the text; subtraction uses U+2212.
  - **Hints stop one step short**: 2 hints (3 for make 10 and down through 10), then a `passOnly` step that carries the answer's ghosts
    (digitsOf, as shapeHints) and the last frame; no earlier step has ghosts or says the answer.
  - **The ten-frame**: `Step.frame?: FrameState` ({ frames: FrameCell[][] }, each frame exactly 10 cells), merged by revealState like
    `picture`, drawn by renderFrames (pictureView.ts) as `.picture.frames > .frame > .cell` into the shared picture host, fitted by
    fitPicture. Cell meanings: 'a' first group (accent/orange), 'b' second group (green); which number each is varies by strategy: count on and make 10 'a' is the bigger number, near double 'a' is the smaller, count up 'a' is b, down through 10 'a' is the ten, 'ring' a dashed slot to count into (count up), 'gone'
    taken away (faded grey with a cross, either colour), 'empty' a plain slot. Level 2 shows a second frame for the teens. Nothing animates:
    the frame only changes state between hints (Reduce Motion safe).
  - **Layout (Task 4, from the Playwright check)**: the frame's cell CSS is scoped `.frame > .cell` (a bare `.cell` rule had given every
    digit box of every problem a border). A fact whose steps have frames sets `data-frames` on .problem-area at the problem's start, and the
    column problem then gives up to 64px of its height to the frames (never dropping its cell below 42px), so frames are countable (17.8px
    cells on ip15, 21.9px on her iPad with tabs, 33.6px where there was room) and the problem never resizes when a hint shows. Cost: at
    levels 1-2 the problem is drawn smaller where height is tight (ip15 cell 57 -> 41px, ipad102-p-tab 77 -> 70px; ipad102-p unchanged).
- 2026-12-22 (coins brainstorm, no code yet): research + decisions in docs/research/2026-12-22-coins-and-money.md. Build-an-amount is the main mode (she enjoys it); hidden total + check; hints = over/under, then a starting coin, then Pass. Open: pennies vs 5c rounding; ladder sketch awaiting approval. Visual companion server was started on $PUBLISH_PORT (stop it when done).
- 2026-12-22 COINS BUILT (branch feat/coins; spec docs/superpowers/specs/2026-12-22-coins-design.md, plan docs/superpowers/plans/2026-12-22-coins.md): levels 1-3 only. `Problem.money {mode build|count, level, answer, pile?}` (placeholders op +/0/0/0 like `sense`); own ladder `progress.money` (v13, new + migrated saves start at level 2, no welcome); share MONEY_SHARE 1/6 of problems, 1/4 of those count-a-pile; mastered (level 3, window mean >= .8) fades x0.25.
  Build: tray + table (state in app.ts, max 20 coins), Check button, running total never shown; any combination summing to the target is right; Check on an empty table is ignored. Hints: 1 = not enough / too much / exactly (text from the table now; app re-solves with the table on each Hint press), 2 = largest coin that fits (or take the biggest off), then Pass-only = one greedy way (Pass also fills the table with it). Count: biggest coin first, then running totals minus the last coin.
  Ranges: L1 6-30 (penny/nickel/dime), L2 11-50 (+quarter), L3 26-100; build targets are never a single coin value. Coins larger than 8 on the table shrink to 30px (below the 44px tap size) so 20 fit. Layout check: .context/playwright/money-shots.mjs (standalone; `moneyShare=0` added to shots.mjs withShare so its old flows stay plain).
  Later (design "Future levels"): level 4 limited tray, 5-7 dollars/bills (needs decimal entry), 8 fewest coins, making change (Gr4), debug-panel Coins row.

## 2026-12-23 coins: hints are snapshots that a table change dismisses
User tried coins on the iPad ("easy to tap"); hints that followed the table (my review fix) acted as a free live meter. New rule: any change to the table clears the bubble; Hint after a change = fresh too much / not enough / exact; a second Hint with no change = coin to try; then Pass-only. Scoring unchanged (any hint = 0.2). Level 4 = "your purse" (stack counts of each coin): docs/superpowers/specs/2026-12-23-coins-level-4-design.md (draft, awaiting approval).

## 2026-12-24 coins level 4 ("your purse") built on feat/coins-level-4
Level 4 is stage 4 of the money ladder (`MONEY_MAX_STAGE` 4): a build problem carries a `purse` (counts per coin; quarter 0-3, dime 0-4, nickel 0-3, penny 0-5, at most 20 coins), the tray shows a stack count per coin (dimmed and inert at 0), table coin tap returns it. Target = what she "would use" from the purse, so it is always reachable; the limit must bite (the unlimited greedy way does not fit); fixed fallback purse {25:0,10:3,5:1,1:2} / 37¢. Pass and "coin to try" use `src/core/purse.ts` (`canReach`, `purseWay` fewest coins, `coinToTry`); stuck table: hint 2 = "These coins can't make it with what you have. Take one off." Count-a-pile at level 4 = level 3 rules. No progress version bump (shape unchanged); rollback caveat: a build older than this, after she reached level 4, rejects the save and falls back to v12. My calls: build target time 25000 ms (`MONEY_PURSE_TARGET_MS`); purse sizes; stack badge overhangs the coin a few px (layout check measures it against the controls box, not the button).

## 2026-12-24 dollars (Grade 3 money) built on feat/dollars
A second money ladder, not an extension of the coin ladder: progress v14 (`dollars: OpState`, `dollarsOn`), `Money.kind: 'dollars'` (coin problems keep no `kind`, so their values, keys and hints are untouched). Dollars levels 1-3: tray [5,10,25,100,200] up to $5.00; + $5/$10/$20 bills up to $50; + $50/$100 up to $100. Unlocks the first time the coin ladder reaches level 3 and stays on (v13 saves: on if money level >= 3). Share: with it on, each ladder weighs 1 (0.25 once mastered); money chance base*(wc+wd)/2, dollars-given-money wd/(wc+wd); off = the old rng draws exactly. Typed totals use a fixed decimal point (user's choice A): `$ [ ].[ ][ ]`, digits only, fill from the right, boxes 3/4/5 by level. Build targets are never one piece's value (so $100.00 is never a build target; $5.00 only at level 1); no pennies, all amounts multiples of 5c. My calls (not confirmed by the user): target times build 20000 ms / count 15000 ms; largest-first is the Pass way; smaller pieces for big piles so the answer boxes stay on the stage. Spec 2026-12-24-dollars-design.md, plan 2026-12-24-dollars.md.

- 2026-12-24 STACKED LAYOUT for multi-digit mult/div (user feedback: stack 516 ÷ 3 with quotient boxes above). Research: docs/research/2026-12-24-stacked-division-and-multiplication.md (BC requires no algorithm; Gr4 = 2-3 digit x/÷ 1-digit by strategies; no study gives a "stack at grade N"). Proposal, NOT built or approved: stack only multiplication and division levels with a 2+ digit operand (div 7-8, mult's 2-digit levels), one answer box per place above/below the matching digit; facts stay horizontal. Open: answer-only entry vs also boxes for partial steps; keep strategy hints (decomposing) rather than carry/bring-down hints.
- 2026-12-24 (supersedes the proposal above) STACKED mult/div = the addition column, nothing more (user, after seeing a too-detailed mockup). × : stacked like + with small dashed carry boxes above and big answer boxes below. ÷ (1-digit divisor): SHORT division. Answer boxes sit above the dividend digits; a small carry box holds the remainder, which joins the next digit (516 ÷ 3: 5 ÷ 3 = 1 r 2, write 1, carry 2; 21 ÷ 3 = 7; 6 ÷ 3 = 2; answer 172). Working boxes optional, only the answer is scored. Step-by-step working (4 x 3, 10 x 3, ...) only as hints, never extra boxes. Not built, not specced. Open: which levels stack (div 7-8 / mult 7-8; 2-digit too?).
- 2026-12-24 WHICH PROBLEMS STACK (user): basic facts and any x10 / x100 (or the ÷ that undoes it) stay horizontal; once an operand has 2+ digits (and it is not a x10/x100 case) the problem stacks. Needs confirming for division FACTS: 42 ÷ 6 has a 2-digit dividend but is a table fact, so my reading is "stack unless it is a fact (divisor and quotient both 0-10) or x10/x100". Under that reading mult 7-8 and div 7-8 stack, levels 1-6 and 9 do not.
- 2026-12-24 CONFIRMED by the user: a division stacks exactly when the multiplication it undoes would stack. A division that undoes a basic fact (incl. x10 / x100) is treated as a fact and stays horizontal. So 42 ÷ 6 = fact, 72 ÷ 3 (undoes 24 x 3) = stacked. Mult 7-8 and div 7-8 stack; levels 1-6, 9 do not. Next: spec (stacked layout, short division with carry boxes), then plan.
- 2026-12-24 SPEC WRITTEN (draft): docs/superpowers/specs/2026-12-24-stacked-mult-div-design.md. Waiting for the user to read it (open: leading 0 typed vs accepted without, hints not filling the carry boxes).
- 2026-12-24 (user): NO LEADING ZERO in stacked division ("suboptimal to learning"). 345 ÷ 5: the first answer box (over the 3) is greyed and untypable, she carries the 3 into the small box over the 4 and types 6, 9. Typed leading 0 is replaced by the next key; check is by value. Reverses "box count never hints" for stacked ÷ only. Spec updated.
- 2026-12-24 (user, replaces the greyed-box entry above): NO greyed box and NO special entry for stacked ÷. The answer boxes are the usual right-aligned fill, over the dividend digits; 345 ÷ 5 = 69 leaves the box over the 3 empty. A first 0 is replaced by the next key (0 then 2 = 2), so a leading zero cannot be entered. Cost: digits shift left while typing; only the finished answer lines up. Spec updated.

- 2026-12-30 SHORT DIVISION: remainder boxes go INSIDE the bracket in the gaps between dividend digits (Wikipedia "Short division": remainder as a small digit raised before the next digit). Five placements compared (between answer and dividend, below, above answer, tucked in the row, gap columns); the user said her teacher's convention carries little weight (teacher is below this level), so the general convention won. Gap columns rejected: they break ghost-digit numbering. Small boxes optional, never scored. My call: gap = 0.45 of a cell, small box 0.42 of a cell, tap target 44px.
- 2026-12-30 MISSING FACTOR (option 1 of 3, user): a stacked division is shown as `b × [boxes] = a` one time in three (`FACTOR_SHARE` 1/3, display flag `asFactor`, same answer, scoring, hints; no ladder, progress field or migration). BC puts missing numbers with × and ÷ in Grade 4 (Grade 3 add/sub only), so this is ahead of her grade by design. Facts stay as they are; no blanks for facts (2026-11-22). Research on BC unknown-number problems NOT yet saved to docs/research (offered, user has not said yes).

- 2026-12-31 PURSE SPARE COIN (user feedback: build-from-purse often needed every coin): a level-4 purse must be worth MORE than the amount (one spare coin is enough, user). Generating a solvable amount then adding extras was considered; the user said it was only an idea, so the rejection rule was kept. DEV FLAG ?only=<op> is allowed on hostnames starting math-practice-dev. as well as vite dev (the other dev flags are stripped from builds), so it works on the deployed dev site; prod hostname never matches.

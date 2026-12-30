# Running
- Install: `npm install`
- Tests: `npx vitest run` (UI tests use jsdom via `// @vitest-environment jsdom`)
- Typecheck+build: `npm run build` (→ dist/, includes sw.js + manifest)
- Dev: `npm run dev` / built preview: `npm run preview` — both bind 0.0.0.0:$PUBLISH_PORT
  → open http://localhost:$PUBLISH_PORT (iPad: http://<host LAN IP>:$PUBLISH_PORT)
  If $PUBLISH_PORT is unset, they fall back to 5173 / 4173 — only reachable inside the container.
- Regenerate icons from public/icon.svg: `npm run icons`
- Note: `sed -i` fails on the /workspace mount (permission on temp file) — edit with node/Edit tool instead.
- Layout regression check (Playwright):
  1. `PUBLISH_PORT=5173 npm run dev` (background)
  2. `mkdir -p /tmp/claude-1000/pw/out && cp .context/playwright/* /tmp/claude-1000/pw/ && cd /tmp/claude-1000/pw && npm i playwright`
  3. `node shots.mjs` (env: SEEDS=n, VIEWS=[[name,w,h],...], URL=..., OP=÷) → screenshots in /tmp/claude-1000/pw/out
     Exits 1 on any failure; the only accepted one is se-tab `cell 31<38`. Don't pipe it through `tail` (hides the exit code).
  4. Robo (2026-11-08): the same script ends with a Robo flow per view (thinking, hint ×2, rotate and back, wrong,
     mid-walk / high five / kick with a tap-through-the-pad check). `ROBO_ONLY=1` runs just that (~3 min);
     Since 2026-11-11 it also checks the welcome (fixture hiddenAt: null) and day celebrations day-1/3/7/12 (fixture: 9 right
     today, N−1 days up to yesterday, picksUsed = floor((N−1)/5) so day 7/12 owe no pick and play their celebration).
     Fixtures are progress v10 (key math-practice-progress-v10; `shapes` both {level:1, window:[], calibrationLeft:10}) with hiddenAt: Date.now() so other flows get no welcome;
     `RM=1` runs it with prefers-reduced-motion. Screenshots: out/robo-<view>-<state>.png (her iPad: ipad102-p, ipad102-p-tab).
     Every measured state also checks Robo never overlaps the problem, answer boxes, bubble, picture or controls.
  5. Celebrations (2026-11-11): the Robo flow also plays every level-up style, every 20-star style, conga-2 (total 99)
     and conga-10 (total 899) per view, forced with the dev-only URL value ?roboRng=<0..1> (src/main.ts; stripped from
     builds): style k of a group of n is (k + 0.5) / n (level-ups n=9, 20 stars n=7, order as LEVEL_UPS / STAR_STYLES in
     src/core/robo.ts). momentCheck at ~40% and ~70%: nothing over problem/answer/bubble/picture/controls, nothing above or
     below the lane (slots, words, balls, goal; robots' drawn bodies too except in rotating scenes: cartwheel, dance,
     light-show, ball-ride, header), right data-moment, conga robot count; conga-10 also rotates mid-moment.
     Screenshots out/robo-<view>-<level|stars>-<style>-40.png, robo-<view>-conga-<n>-40.png. A fixed roboRng below 1/15
     also makes surprises fire on clean answers (harmless for the check).
  6. Robo's world (2026-11-14): the script ends with a world flow on ipad102-p, ipad102-p-tab, ipad102-l-tab and ip15
     (WORLD_VIEWS; a VIEWS override runs it only for listed names in that set). `WORLD_ONLY=1` runs just that (a minute or two);
     `RM=1 WORLD_ONLY=1` also asserts nothing in the pick animates under Reduce Motion.
     a) Behind the math: fixture day 5 practised, picksUsed 1, five items (WORLD_ITEMS) vs the same with no items:
        problem/answer/controls/every key box identical within 1px; data-world set, world-bg shown; the card
        (data-role="world-card") contains the problem and is under it; key 5 takes its tap; measure() passes (also after a Hint).
     b) The pick: fixture practised 4, 9 right today, picksUsed 0, 3 items; answerNow completes day 5 and the pick must
        open. Checks (pickCheck): frame, 3 kinds and OK inside the viewport, each >= 44px and takes its own tap, tray
        below the frame, no page scroll, the real Robo hidden; the answer doesn't change on a tap/key under the pick.
        Then: choose a ground kind (4 dims, OK still disabled), tap world (135, 250) → ghost of that kind, OK enabled;
        switch kind → ghost follows; rotate and back (still fits, ghost kept); OK → frame data-placed, dims gone, save has
        4 items/picksUsed 1/offer null; the pick closes (≤5 s), measure() passes with Robo back, key 2 changes the answer.
     Screenshots: out/world-<view>-{none,bg,bg-hint,pick,ghost,switched,rotated,cheer,after}[-rm].png.
  7. World celebrations (2026-11-15): the world flow also checks (a) the pick's picture and the background picture have the same
     rect after placing (one frame), (b) a 20-star walk, a conga (total 99) and a day celebration with a world: after the delay+slide the
     problem/keys are off screen, world in focus (data-focus), » >=44px top right, Robo house-door-sized (item 8), a tap on the world
     doesn't end it, » does and keys/controls are back where they were, whole thing under 8 s, conga under 6.4 s. RM=1: no transform.
     Screenshots out/world-<view>-cel-{stars,conga,day}.png. Run from /tmp/claude-1000/pw with playwright installed there.
  8. Robo in scale (2026-11-15): smallRoboCheck runs on every world celebration above (WORLD_ITEMS) and, in a section at the end,
     for three worlds (one tree, a house at the very bottom, a crowded one) x stars/conga/day on ipad102-p, ipad102-l-tab and
     ip15-land (852x393; sampled at 250 ms and 1.4 s). Asserts: Robo's boxes inside the viewport (only the day scene is held to left/right;
     the walk and the conga come in from the sides), height >= 20px (the floor) and < a door at his depth (skipped where the 20px floor
     applies: ip15-land and small phones), the day words on screen, a nearer house covers <= 60% of his box. Screenshots
     out/scale-<view>-<world>-<stars|conga|day>-<0|1>.png (-1 only for bottom-house); STATS=1 prints each case's numbers. Takes ~10 min with WORLD_ONLY=1;
     don't use `timeout` below 15 min. PUBLISH_PORT may be taken (5173): pass URL=http://localhost:<the port in dev.log>.
  9. Blank shapes (2026-11-22): `?shapeShare=<0..1>` (dev only, src/main.ts, stripped from builds) sets the share of add/sub problems
     that are blanks (default 1/3). shots.mjs adds `?shapeShare=0` to every flow except the shapes one (so `answerNow`, which reads the
     top/bottom rows, and the op retry loop never meet a blank). The shapes flow (end of the script; `SHAPES_ONLY=1` runs just it, ~1 min
     at SHAPE_SEEDS=3, default 24 (~15 min for four views; 8 seeds never drew stage 2 `flipped`); skipped by WORLD_ONLY) runs on ipad102-p, ipad102-p-tab, ipad102-l-tab and ip15 with `?shapeShare=1`
     and a fixture of addition level 4, only addition unlocked, shapes.addition.level 1, 2, 3 in turn (calibrating, so each problem is
     exactly that stage). Per stage x seed: fresh, hint 1, rotated mid-hint and back, hint 2, Pass; each state runs measure() (problem,
     answer, bubble, picture, controls, Robo don't overlap or leave the screen) plus blankCheck (sum on one line inside its box, parts
     not overlapping, boxes inside the sum and >= 38px, digits >= 20px, the shape belongs to the stage, stage 3 has a two-digit number).
     Also asserts hints never fill the boxes and a hint exists. Screenshots out/shapes-<view>-s<stage>-<state>.png (first seed). The
     line prints which shapes were seen per stage, and the flow FAILs if any shape of any stage was never drawn (raise SHAPE_SEEDS).
     Subtraction (2026-11-23): the same flow runs per op, `SHAPES_OP=+|-|both` (default both; `SHAPES_ONLY=1` still works). The subtraction fixture has addition and
     subtraction unlocked (loading requires addition), subtraction level 4 (stage 3 needs >= 3), addition at level 9 (review share only), shapes.subtraction.level =
     stage; a seed whose first problem is still addition is re-opened with another Date.now. blankCheck reads the op from the sign in the DOM (U+2212) and
     checks the shape against the op's table (mirrors src/core/shapeTables.ts: `-` s1 missing-b, s2 missing-a/flipped, s3 missing-b/missing-a); coverage is per op.
     Screenshots for subtraction: out/shapes-sub-<view>-s<stage>-<state>.png. Runtime: ~15 min per op at the default 24 seeds (measured: 28 min for both ops, 4 views; use a 40+ min timeout
     or run in the background); `SHAPES_ONLY=1 SHAPES_OP=-` alone is ~14 min.
  10. Block problems (2026-11-23): `?blockShare=<0..1>` (dev only, src/main.ts, stripped from builds) sets the share of add/sub problems that
     are base-ten blocks (default 1/4 of those that aren't shapes; the shape draw comes first, so the flow also passes shapeShare=0).
     shots.mjs adds `blockShare=0` (and `shapeShare=0`) to every other flow via withShare. `BLOCKS_ONLY=1` runs just the block flow (last in the
     script; skipped by WORLD_ONLY/SHAPES_ONLY/ROBO_ONLY): views ipad102-p, ipad102-p-tab, ipad102-l-tab, ip15; ops `BLOCKS_OP=+|-|both`
     (default both); fixture: the op at arithmetic level 6 (stage 3 needs level >= 5), subtraction also unlocks addition at level 9 (its
     problems are skipped), blocks.<op>.level = stage 1, 2, 3 (calibrating). The form is random, so seeds are opened until each form
     (blocks-number typed, blocks-blocks and number-blocks tapped) has `BLOCK_SEEDS` problems (default 6). Each state: measure() (cell/key
     checks skip what a tap form hides) + blockCheck (question parts inside .problem-area/.stage and not overlapping, typed boxes >= 38px and
     not clipped, three choices: equal tops, side by side, inside the controls, below Hint/Pass, >= 64px, picture inside its button, pad
     hidden). Hint 1 on every problem (tap forms: exactly one .choice.dim, never the answer, same border/background as a plain choice, only
     faded). First problem per stage x form: tap forms rotate and back with the choices showing, a wrong tap (red border, disabled), the right
     tap (green, checked after the bounce); typed form: Pass to the ghost digits. Per view (addition): a right answer whose next problem
     goes typed->tapped and tapped->typed must keep its celebration playing ([data-moment] before and after the switch, nothing over
     problem/controls). The line prints the choice and group unit (px) seen. Screenshots out/blocks-[sub-]<view>-s<stage>-<form>-<state>.png
     and out/blocks-<view>-cel-<from>-<to>.png. Runtime: measured 11.5 min for both ops, 4 views, BLOCK_SEEDS=6 (run it in the
     background; BLOCK_SEEDS=1 BLOCKS_OP=+ is a ~3 min smoke run). The views must keep three choices across: a choice's unit can drop to
     ~5.8px on ip15 (a 9-ten picture), 7-12px on the iPads.
  11. Number sense (2026-12-13): `?numberShare=<0..1>` (dev only, src/main.ts, stripped from builds) sets the share of ALL problems that are
     number sense (default 1/6, half skip-counting, half place value; drawn before the op). withShare adds `numberShare=0` to every other flow.
     `NUMBERS_ONLY=1` runs just the numbers flow (last in the script; skipped by WORLD_ONLY/SHAPES_ONLY/BLOCKS_ONLY/ROBO_ONLY; a VIEWS override
     limits it to listed names) on ipad102-p, ipad102-p-tab, ipad102-l-tab, ip15 with `?numberShare=1&shapeShare=0&blockShare=0`. Fixture:
     progress v12 (key math-practice-progress-v12; open() takes the key as its 7th argument), welcome null, numbers.skip and numbers.place
     both at stage 1, 2, 3 in turn (calibrating). Seeds are opened until each style of the stage (s1 next/blocks, s2-3 next/gap/worth) has
     `NUMBER_SEEDS` problems (default 6; duplicates skipped). Per problem: fresh, hint 1, rotated and back, hint 2 (and no third hint), Pass;
     each state runs measure() + senseCheck (skip: five slots, one blank in the style's place, contents inside their slots, on one line, not
     overlapping, digits >= 20px, boxes >= 38x20 inside the row; E: line parts inside the stage, not overlapping, blocks drawn and inside the group;
     D: number inside the stage with one .mark, three buttons equal tops, side by side, inside the controls, below Hint/Pass, >= 64px, pad
     hidden) + shortCheck after each hint (no "answer is", empty boxes, no ghosts, no green). D: hint 1 dims nothing, hint 2 exactly one wrong;
     the first D per stage is reopened (same seed) for a wrong tap (red, disabled) and the right tap (green). Pass on typed styles must ghost the
     answer. Random rows almost never contain 1000, so each view also draws six widest stage-3 rows (four digits / four boxes) through the dev
     server's own senseProblemView (`import('/src/ui/senseProblemView.ts')` in the page), portrait and landscape. The line prints styles seen
     per stage, max digits, and font px (next/gap/wide/worth) and E's block unit; FAILs if a style was never drawn. `ALL=1` lists every issue.
     Screenshots out/numbers-<view>-s<stage>-<style>-<state>.png (first problem per stage x style), out/numbers-<view>-wide-<i>[-rot].png.
     Since v12 the app saves under math-practice-progress-v12 (SAVE_KEY in shots.mjs); the older flows' v11 fixtures are read once and upgraded,
     so anything reading the save back must use SAVE_KEY (the world pick check did; fixed 2026-12-13).
     Runtime: measured 11.5 min (694 s) for the four views at NUMBER_SEEDS=6 (run it in the background); `NUMBER_SEEDS=1` with two views is a ~70 s smoke run.
  12. Friends move in (2026-12-14): `FRIENDS_ONLY=1` runs just the friends flow (the very last one; skipped by ROBO_ONLY/WORLD_ONLY/SHAPES_ONLY/
     BLOCKS_ONLY/NUMBERS_ONLY, and FRIENDS_ONLY skips all the others; a VIEWS override limits it to listed names) on ipad102-p, ipad102-p-tab,
     ipad102-l-tab, ip15. Fixtures are progress v12 (SAVE_KEY; open() 7th arg), day 3 practised, picksUsed 1 (no pick owed), so only a
     move-in is owed. a) Move-in (MOVEIN_ITEMS: two vacant houses + a tree): the first right answer opens `[data-role="movein"]`; moveInCheck:
     frame, 3 friend buttons and OK inside the viewport, >= 44px, take their own tap, below the frame, no page scroll, real Robo hidden,
     "Who should move in?", 4 pick-dims none over the house (drawn x +-30, y -64..0 x depthScale) and the pick-zone holds it; OK disabled
     until a friend; the pad is inert under it; choose Boom, rotate and back (fits, choice kept), OK -> "Welcome home, Boom!", dims gone,
     save has boom on house 0; a second OK changes nothing; after the cheer the prompt returns for house 2 with Beep/Room (Boom not
     offered), OK saves it, prompt closes, measure() passes, the pad works, the blurred world has no friend. b) Waving (FRIEND_ITEMS: Beep
     at a far-left house x 14, Boom at a far-right house x 258, Room at x 140 y 320): a 20-star walk (?roboRng=0), a conga (total 99),
     a day celebration. The friends live inside the scene <img> (an SVG data URI), not the DOM: friendBoxes decodes the sharp picture's
     src, reads each `[data-friend] > svg` x/y/width/height and maps it through the viewBox. Asserts 3 friends, each inside the viewport and
     shorter than a door at its depth (28 x depthScale), Robo's .robo-slot boxes overlap none (at 40% and 70% of the scene's own animation
     length AND every ~250 ms of the whole scene; overlaps print as `room 16x13 feet+25` = w x h px, Robo's feet px nearer), the sharp
     picture waves (@keyframes) or under RM=1 doesn't, the blurred picture has no data-friend, answer -> math back < 8 s, conga scene
     < 6.4 s. Each view prints one line per celebration (scene ms, total ms, friend height/door px). `RM=1 FRIENDS_ONLY=1` also asserts
     nothing animates in the prompt. Screenshots out/friends-<view>-movein[-chosen|-rotated|-cheer|-2].png and
     out/friends-<view>-cel-<stars|conga|day>[-40|-70].png (-rm suffix under RM). Runtime ~3 min for four views.
     The older world/scale fixtures now house friends (WORLD_ITEMS' house: beep; scale bottom-house: beep; crowded: beep/boom/room), else a
     vacant house owes a move-in on the first right answer and the celebrations never play; the pick flow lets a friend move in when the
     pick placed a house.
  13. Mental-strategy hints (2026-12-15): `STRATEGY_ONLY=1` runs just the strategy flow (the very last one; it also runs in the default full
     run, and every other *_ONLY skips it; STRATEGY_ONLY skips all the others) on ipad102-p, ipad102-p-tab, ipad102-l-tab, ip15 (a VIEWS override runs
     it on every listed view instead, e.g. se-tab or a 320px phone). Fixtures (progress v11 key, upgraded): the op at level 1 or 2, welcome null,
     subtraction also unlocks addition at level 9 (its problems skipped), a world (WORLD_ITEMS, day 3 practised, picksUsed 1: nothing owed),
     `?shapeShare=0` (withShare adds blockShare/numberShare=0). Facts are random: seeds are opened until each strategy branch has `STRATEGY_SEEDS`
     problems (default 1, distinct facts): add L1 on (count on) / dbl (double), add L2 near (near double) / ten (make 10), sub L1 up (count up),
     sub L2 down (down through 10); FAILs on a branch never drawn. Per problem: fresh (no picture), each Hint until the button says "That's every
     hint!" (2 hints; ten and down 3), rotated after hint 1 and back (same cell kinds), Pass, passed (ghosts = the answer, frames still shown), Next
     (picture cleared). Each state: measure() + strategyCheck (1-2 `.picture.frames > .frame`, each exactly 10 `.cell`, inside the picture host,
     the viewport and the card; not over the problem, bubble, controls, pad, message; Robo and his bubble over no frame; cells >= 12px on ipad*
     views; the card = union(.problem-anchor, picture host) +-14px within 1.5px; the problem's digit boxes have no border (a bare `.cell` frame rule
     once leaked onto them); RM=1: no animation in the picture host) + shortCheck after each hint and no hint text "= <answer>". The line prints the
     facts per branch, frame cell px (min..max) and frames/host/card widths. Screenshots out/strategy-<view>-<add|sub>-L<level>-<branch>-<state>.png
     (first problem per branch). Runtime ~1.5 min per run for the four views at STRATEGY_SEEDS=1. Measured 2026-12-15 after the fixes: cells 33.6px
     (ipad102-p, -l-tab), 21.9..33.6 (ipad102-p-tab), 17.8 (ip15). ip15-land 17.8. se-tab (375x553) and a 320x568 phone have no room at all
     (VIEWS run FAILs: frames in a 0px host, clipped; those views already fail `cell 31<38` / `cell 34<38` with no picture; known, left).
     STRATEGY_SEEDS=3 (also draws 5+5, 9+9, 7-7, 11-3) passes too. Note: the older flows (the per-level loop only measures ×/÷; the Robo/world/friends fixtures carry a running multiplication
     welcome) never draw a frame; the strategy flow (`runStrategy`) is part of the default full run and is what measures the ten-frames.
  - Robo poses/moments preview (dev only, not built): /robo-preview.html and /robo-preview.html?moment=walk|walk-friend|<level-up style>|stars-<20-star style>|conga-2|conga-5|conga-10|kick|day-1|day-3|day-7|day-12|welcome|peek|surprise|wrong|right|up (&size=68 for a short lane)
  - Gotchas: $PUBLISH_PORT may already be taken by another process — then Vite picks the next port (check dev.log) and the
    URL must match. Vite's file watcher can miss edits on the /workspace mount: if a run looks like old code,
    `curl -s $URL/src/ui/app.ts | grep <new code>` and restart Vite with `--force`. Never `pkill -f "vite --host"`
    from a command line containing that text (it kills its own shell) — kill the PID from `ss -ltnp`.
- Public HTTPS via ngrok (for iPad PWA/offline testing): `npm run preview` then
  `~/.local/bin/ngrok http $PUBLISH_PORT --host-header=rewrite` (background) → https://slate-washer-unreal.ngrok-free.dev
  (static dev domain). `--host-header=rewrite` is required: vite preview 403s unknown Host headers.
  Needs ngrok domains granted (see domains.md) + authtoken set via host `docker exec -it` (lost on restart).
- Deploy (2026-10-25): two repos, same code + workflow, each GitHub Pages w/ custom domain, built at root:
  remote `dev` = jrstarke/math-practice-dev → math-practice-dev.jamiestarke.com (user pushes manually);
  remote `prod` = jrstarke/math-practice → math-practice.jamiestarke.com (user pushes when ready).
  User pushes from the host (container has no GitHub auth). DNS is on Cloudflare (proxied IPs 104.21.x/172.67.x).
  Custom domains are blocked by the container firewall — can't curl them from here.
  14. Coins (2026-12-22, level 4 added 2026-12-24): `cp .context/playwright/money-shots.mjs /tmp/claude-1000/pw/ && cd /tmp/claude-1000/pw && URL=http://localhost:5173 SEEDS=2 node money-shots.mjs` (dev server running). Build-an-amount and count-a-pile at levels 1-4 on six views; level 4 taps every coin until its stack is empty and checks the stack badges. Standalone (not part of shots.mjs); VIEWS='[["ip15",393,852]]' limits views.
  15. Dollars (2026-12-24): the same `money-shots.mjs` run covers coins levels 1-4 and dollars levels 1-3 (fixture v14, coins settled at 3, dollars calibrating, `dollarsOn` true), on all six views; results show as `dbuild1..dcount3`. To try dollars by hand on a fresh profile: open the app with `?dollarsOn=1&moneyShare=1` (dev only).
  14. Stacked multiplication/division (2026-12-24): no new flow; the main level loop already walks every hint on every view. `LEVELS='[7,8]' SEEDS=3 OP='×' node shots.mjs`
     and the same with `OP='÷'` (new LEVELS env override, JSON array; the run then carries on into the other flows, so stop it once the L7/L8 or D7/D8 lines are
     printed). Results after the fix: division only the accepted se-tab `cell 31<38`. Multiplication: se-tab same; the picture was clipped on her iPad (ipad102-p-tip/-p-tab),
     ip15 and others until `.problem-area[data-stacked]` (styles.css; app.ts sets it for a stacked problem) reserved up to 96px of the column's height for the picture.
     Still `picture clipped` by 3-15px at hint 3 (the host scrolls inside, nothing is lost) on se-standalone (L7), se-land (L8) and ipad6-p-tabs-tip (L7-8); not her iPad.
     2026-12-30: `FACTOR_SHARE=0|1` (default 0) picks the bracket or the one-line `b x [] = a` view for ÷. `cp .context/playwright/division-boxes.mjs /tmp/claude-1000/pw/ && cd /tmp/claude-1000/pw && node division-boxes.mjs` (dev server up; env URL, SEEDS=3, VIEWS) checks D7/D8 on 9 views: small boxes >= 44px, centred in their gap, hit-test to themselves, answer boxes over their digit and drawn, nothing off screen; factor view inside the screen. Result: all ok; shots.mjs ÷ with FACTOR_SHARE 0 and 1 and × show only the known failures above.

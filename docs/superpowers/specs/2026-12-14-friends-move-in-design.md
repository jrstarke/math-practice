# Friends move in (Robo's world, part 2)

Date: 2026-12-14. Status: DRAFT, awaiting the builder check and the user's approval.
Follows `2026-11-11-robos-world-design.md` ("Her friends move in") and `2026-11-15-robo-in-scale-design.md` (houses are
bigger than Robo's door-height so friends fit).

## Intent and why

Her progress has been slow, and the user wants more reasons for her to want the next problem. The world is already the
incentive for keeping up with the math (a pick every 3 days practised). This release gives the houses she builds an
owner: Beep, Boom and Room, the characters she drew, move into her houses, and when a celebration plays in the world
they stand by their houses and wave. A house stops being a drawing and becomes someone's home.

It must stay an incentive, not a toy (decision 2026-11-15: "no free-explore mode"). Friends never respond to taps and
are seen only in the sharp world, which appears for a pick, a move-in or a celebration.

## Goals

- When a house has no friend living in it and a friend has no home, she is asked who moves in, with the world dimmed
  to that one house (the same dim the item pick uses to show where a kind may go).
- She picks from the friends without a home (up to three), presses OK, and that friend lives in that house for good.
- In the world celebrations (20 stars, the 100s conga, the day streak) every housed friend stands beside their own
  house and waves, in their own look and way of moving.
- Friends are drawn from the `character/` SVGs (the child's art is the source of truth), under a door's height.
- Her existing houses count: a world with houses already placed offers move-ins on her next right answer.

## Non-goals (this release)

- More than three friends; friends arriving by stars or any other way (the user: "She will be making other friends
  I'm sure"). The three are a fixed list, written so a fourth is a data change plus art.
- Moving a friend to another house, or a house with two friends.
- Friends in the strip celebrations, the level-up scenes, the conga line (its extra robots stay generic Robo clones)
  or in the blurred world behind the math.
- Friends reacting to taps, walking around, or doing anything but standing and waving.
- Release 3 (areas that grow). Friends are keyed by house, and houses already carry `area`, so nothing here blocks it.

## Anti-goals

- The world becoming the reason to open the app (friends only ever show in a pick, a move-in or a celebration).
- A move-in or a wave making a celebration longer. The world celebration limits stay (about 8 s with the slides; conga
  under 6.4 s).
- A prompt landing under a hint or after a Pass, or covering her work (the same rules a pick already follows).

## Constraints (from the code today)

- The world is one static SVG string (`sceneSvg`, `src/ui/world/scene.ts`) drawn as a picture; Robo is a separate DOM
  figure laid over it, with `front.ts` redrawing nearer things on top of him. Placed items are sorted by `y`, so what is
  nearer draws over what is behind.
- Only Robo has a code figure (`createFigure`). Beep, Boom and Room exist only as SVG files in `character/` (400 wide;
  Beep's canvas is 560 tall, the others 520), each with its own CSS animation; `*-moves.svg` show their arms and
  range of motion. `character/robot-character.md` describes them and says the SVGs are the source of truth.
- Robo is `ROBO_WORLD_H` 24 units tall at scale 1, a door is `HOUSE_DOOR_H` 28, both times `depthScale(y)`.
- A world is `{ items, picksUsed, offer }` inside progress v12. `isValidWorld` is strict about items; `repairWorld`
  forgives only a bad offer.
- Robo's celebration spot (`chooseSpot`) and the conga's lane (`chooseLaneY`, `src/ui/world/spot.ts`) steer clear of
  placed things by a half-width per kind.
- iPad only (iPadOS 18); the layout check runs four views and lists any overlap.

## Approaches considered

1. **Friends inside the world picture (chosen).** Each housed friend is drawn into the scene SVG beside their house,
   from the `character/` art. Depth ordering is free (they sort with everything else, so a nearer house or tree covers
   them), they appear wherever the world is drawn, and the art needs no rebuild. Waving is an animation inside the
   picture, on only in the sharp celebration scene. Risks: lines drawn at 400 units must be thickened to stay readable
   at about 60 px; animation inside a picture must stop under Reduce Motion.
2. **Rebuild each friend as a Robo-style figure laid over the picture.** More control (a friend could run out later),
   but three characters redrawn with posable parts, and a nearer-things cover layer for every friend. Not needed to
   stand and wave. Can come later if friends are to move.
3. (Rejected) Friends as plain icons on the houses: cheap, but not the characters she drew.

The user left the how to me; this was my pick.

## The design

### Data

- A `house` item may carry `friend?: 'beep' | 'boom' | 'room'` (no new field on the world, no progress version bump:
  an absent `friend` is a vacant house). Items are never removed, and nothing here removes one.
- Validation: `friend`, when present, is one of the three names and appears on at most one house; only a house may
  carry it. A world that breaks this fails validation like a bad item does (so a hand-edited save is rejected the same
  way a bad item is today).
- Derived, never stored: *vacant houses* = house items without a friend; *homeless friends* = the names on no house.
  A move-in is owed when both are non-empty. Because it is derived, a reload mid-prompt re-offers it with no saved
  state, and her existing houses are offered on her next right answer.
- When several houses are vacant, the oldest placed (first in `items`) is offered first; after each OK the rule
  re-applies until no vacant house or no homeless friend remains (the user's "repeat until" rule).

### The move-in prompt

- It is the pick's overlay again, in a second mode: the world fills the screen, everything except the chosen house is
  dimmed with the existing `pick-dim` look (a rectangle around the house; if a nearer house shows inside the bright
  rectangle that is accepted, but the builder should try to keep the box tight), Robo asks **"Who should move in?"**,
  and the tray shows one button per homeless friend (their picture and name; each at least 44 px, tap = selected).
  OK stays disabled until one is chosen. There is no skip and no way out but OK, as a pick has none.
- On OK: `sound.pop()`, the friend appears beside the house, Robo cheers (a line like "Welcome home, Beep!"; wording
  is the builder's call, kept short, in the cheer-line list's tone), the world is saved, then the overlay closes or goes
  straight to the next vacant house if one remains.
- When it opens: the same rules as a pick. Right after she places a house and presses OK, it follows in the same
  overlay (after the cheer); otherwise (existing houses, a reload) it opens on her next right answer, held back behind
  a playing celebration and never under a Hint or after a Pass, exactly like a pick that is waiting. A pick and a
  move-in owed together: the pick first, then the move-in.
- A pending welcome (after an unlock) is no reason to hold it back: whatever a pick does about a welcome, the move-in does too.

Date: 2026-12-14. Status: DRAFT, awaiting the builder check and the user's approval.
Follows `2026-11-11-robos-world-design.md` ("Her friends move in") and `2026-11-15-robo-in-scale-design.md` (houses are
bigger than Robo's door-height so friends fit).

## Intent and why

Her progress has been slow, and the user wants more reasons for her to want the next problem. The world is already the
incentive for keeping up with the math (a pick every 3 days practised). This release gives the houses she builds an
owner: Beep, Boom and Room, the characters she drew, move into her houses, and when a celebration plays in the world
they stand by their houses and wave. A house stops being a drawing and becomes someone's home.

It must stay an incentive, not a toy (decision 2026-11-15: "no free-explore mode"). Friends never respond to taps and
are seen only in the sharp world, which appears for a pick, a move-in or a celebration.

## Goals

- When a house has no friend living in it and a friend has no home, she is asked who moves in, with the world dimmed
  to that one house (the same dim the item pick uses to show where a kind may go).
- She picks from the friends without a home (up to three), presses OK, and that friend lives in that house for good.
- In the world celebrations (20 stars, the 100s conga, the day streak) every housed friend stands beside their own
  house and waves, in their own look and way of moving.
- Friends are drawn from the `character/` SVGs (the child's art is the source of truth), under a door's height.
- Her existing houses count: a world with houses already placed offers move-ins on her next right answer.

## Non-goals (this release)

- More than three friends; friends arriving by stars or any other way (the user: "She will be making other friends
  I'm sure"). The three are a fixed list, written so a fourth is a data change plus art.
- Moving a friend to another house, or a house with two friends.
- Friends in the strip celebrations, the level-up scenes, the conga line (its extra robots stay generic Robo clones)
  or in the blurred world behind the math.
- Friends reacting to taps, walking around, or doing anything but standing and waving.
- Release 3 (areas that grow). Friends are keyed by house, and houses already carry `area`, so nothing here blocks it.

## Anti-goals

- The world becoming the reason to open the app (friends only ever show in a pick, a move-in or a celebration).
- A move-in or a wave making a celebration longer. The world celebration limits stay (about 8 s with the slides; conga
  under 6.4 s).
- A prompt landing under a hint or after a Pass, or covering her work (the same rules a pick already follows).

## Constraints (from the code today)

- The world is one static SVG string (`sceneSvg`, `src/ui/world/scene.ts`) drawn as a picture; Robo is a separate DOM
  figure laid over it, with `front.ts` redrawing nearer things on top of him. Placed items are sorted by `y`, so what is
  nearer draws over what is behind.
- Only Robo has a code figure (`createFigure`). Beep, Boom and Room exist only as SVG files in `character/` (400 wide;
  Beep's canvas is 560 tall, the others 520), each with its own CSS animation; `*-moves.svg` show their arms and
  range of motion. `character/robot-character.md` describes them and says the SVGs are the source of truth.
- Robo is `ROBO_WORLD_H` 24 units tall at scale 1, a door is `HOUSE_DOOR_H` 28, both times `depthScale(y)`.
- A world is `{ items, picksUsed, offer }` inside progress v12. `isValidWorld` is strict about items; `repairWorld`
  forgives only a bad offer.
- Robo's celebration spot (`chooseSpot`) and the conga's lane (`chooseLaneY`, `src/ui/world/spot.ts`) steer clear of
  placed things by a half-width per kind.
- iPad only (iPadOS 18); the layout check runs four views and lists any overlap.

## Approaches considered

1. **Friends inside the world picture (chosen).** Each housed friend is drawn into the scene SVG beside their house,
   from the `character/` art. Depth ordering is free (they sort with everything else, so a nearer house or tree covers
   them), they appear wherever the world is drawn, and the art needs no rebuild. Waving is an animation inside the
   picture, on only in the sharp celebration scene. Risks: lines drawn at 400 units must be thickened to stay readable
   at about 60 px; animation inside a picture must stop under Reduce Motion.
2. **Rebuild each friend as a Robo-style figure laid over the picture.** More control (a friend could run out later),
   but three characters redrawn with posable parts, and a nearer-things cover layer for every friend. Not needed to
   stand and wave. Can come later if friends are to move.
3. (Rejected) Friends as plain icons on the houses: cheap, but not the characters she drew.

The user left the how to me; this was my pick.

## The design

### Data

- A `house` item may carry `friend?: 'beep' | 'boom' | 'room'` (no new field on the world, no progress version bump:
  an absent `friend` is a vacant house). Items are never removed, and nothing here removes one.
- Validation: `friend`, when present, is one of the three names and appears on at most one house; only a house may
  carry it. A world that breaks this fails validation like a bad item does (so a hand-edited save is rejected the same
  way a bad item is today).
- Derived, never stored: *vacant houses* = house items without a friend; *homeless friends* = the names on no house.
  A move-in is owed when both are non-empty. Because it is derived, a reload mid-prompt re-offers it with no saved
  state, and her existing houses are offered on her next right answer.
- When several houses are vacant, the oldest placed (first in `items`) is offered first; after each OK the rule
  re-applies until no vacant house or no homeless friend remains (the user's "repeat until" rule).

### The move-in prompt

- It is the pick's overlay again, in a second mode: the world fills the screen, everything except the chosen house is
  dimmed with the existing `pick-dim` look (a rectangle around the house; if a nearer house shows inside the bright
  rectangle that is accepted, but the builder should try to keep the box tight), Robo asks **"Who should move in?"**,
  and the tray shows one button per homeless friend (their picture and name; each at least 44 px, tap = selected).
  OK stays disabled until one is chosen. There is no skip and no way out but OK, as a pick has none.
- On OK: `sound.pop()`, the friend appears beside the house, Robo cheers (a line like "Welcome home, Beep!"; wording
  is the builder's call, kept short, in the cheer-line list's tone), the world is saved, then the overlay closes or goes
  straight to the next vacant house if one remains.
- When it opens: the same rules as a pick. Right after she places a house and presses OK, it follows in the same
  overlay (after the cheer); otherwise (existing houses, a reload) it opens on her next right answer, held back behind
  a playing celebration and never under a Hint or after a Pass, exactly like a pick that is waiting. A pick and a
  move-in owed together: the pick first, then the move-in.
- Not while a welcome (after an unlock) is pending is not a rule here: the welcome is a problem-set rule and a move-in
  is an overlay, same as a pick, so whatever a pick does the move-in does.

### Friends in the world

- A housed friend stands beside their house, feet on the house's ground level (a few units in front, so the house
  draws behind them), on the side with room (the right unless the house is near the right edge of the area, then the left).
- Height: `ROBO_WORLD_H x depthScale(y)` for all three (a bit under a door), each fitted to its drawn bounds
  (Beep is on a taller canvas; Room is wider). Strokes are thickened in the scene so the outline reads at that size.
- Standing still in the pick, the move-in prompt and any picture of the world; **waving only in the sharp celebration
  scene** (the stars, conga and day celebrations), each friend with their own way (Beep leans or rolls, Boom stomps or
  clamps, Room glides or spins), staggered so they don't wave in unison. The wave is a small repeating motion drawn
  from `*-moves.svg`; the builder derives it and the user checks it on the iPad. Reduce Motion: no animation, a still
  friend (celebrations already fall back to still scenes there).
- Not drawn in the blurred world behind the math.
- Robo's spot and the conga's lane treat each friend as an obstacle (a half-width of about 10 units, times depth), so Robo
  never stands in or walks across a friend. Their sparkles, words and the layout rules that keep Robo clear of the problem
  and the controls are unchanged.

### Edge cases

- A fresh world with no houses: nothing changes. A house placed with all three friends already housed: no prompt.
- All three friends housed and a fourth house placed: stays vacant (until more friends exist).
- A house near the area's edge: the friend goes to the side that fits inside the area (x 0..270).
- A rotation or resize while the prompt is open: it re-fits like the pick (the user's earlier rule: still fits, choice kept).

## Constraints on testing

- Core (pure, unit-tested): placing a friend, vacant/homeless derivation, oldest-first order, validation of
  `friend` (unknown name, two houses with one friend, friend on a tree), `repairWorld` behaviour.
- Scene: a housed friend is in the scene SVG beside the right house, sorted by depth; blurred scene has none;
  `chooseSpot` and `chooseLaneY` avoid them.
- Layout check (Playwright, `shots.mjs`, a new flow like the world flow, notes in `.context/running.md`): the move-in on
  ipad102-p, ipad102-p-tab, ipad102-l-tab and ip15: friend buttons >= 44 px and inside the viewport, the dim leaves
  the house bright, OK works, the friend then appears; and a world celebration with three housed friends: each friend
  inside the viewport, height under a door at their depth, not overlapped by Robo, celebration still under its time limit.

## Left to the builder

- The exact wave for each friend, the stroke thickening, the cheer wording, and how the move-in prompt is wired into the
  pick overlay and `app.ts`.
- Whether the friend's offered picture in the tray is the standing art as-is.
- Sound beyond the existing pop.

## For the user to check on her iPad

1. Place a house: the move-in follows; the dimmed world shows which house.
2. The three friend buttons are easy to tap and read.
3. A friend beside a house looks like her drawing at that size; a nearer house covers them correctly.
4. In a 20-star walk, the conga and a day celebration, each friend waves in their own way, Robo is never on top of one.
5. With Reduce Motion on, nothing moves.

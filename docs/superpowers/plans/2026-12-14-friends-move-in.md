# Friends Move In Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Beep, Boom and Room move into the houses she places (she picks who, one house at a time) and wave beside them in the world celebrations.

**Architecture:** A `house` item may carry `friend`; "vacant house", "homeless friend" and "a move-in is owed" are derived from the saved items (no new state, no progress version bump). Friends are drawn into the world's scene SVG from the `character/` art, so depth ordering is free; they wave only in the sharp celebration picture. The move-in prompt is a second full-screen overlay beside the pick, dimmed to one house, and rides the pick's existing "owed / held back / never under a hint" machinery in `app.ts`.

**Tech Stack:** vanilla TypeScript, Vite (`?raw` imports), Vitest (+ jsdom), Playwright layout check (`.context/playwright/shots.mjs`).

**Spec:** `docs/superpowers/specs/2026-12-14-friends-move-in-design.md`

## Global Constraints

- Friend names are exactly `beep`, `boom`, `room` (display "Beep", "Boom", "Room"); the art is `character/goggle-robot.svg` (Beep), `character/boom.svg`, `character/room.svg`. The SVGs are the source of truth.
- A friend is `ROBO_WORLD_H` (24) world units tall at scale 1, times `depthScale(y)`: always under a door (`HOUSE_DOOR_H` 28).
- No progress version bump (stays v12); `friend` is optional on `WorldItem`; only a `house` may carry one; a name appears on at most one house.
- Friends are NOT drawn in the blurred world behind the math; they wave ONLY in the sharp picture while a world celebration plays; Reduce Motion: no animation anywhere.
- Prompt copy: Robo asks **"Who should move in?"**; cheer is short ("Welcome home, Beep!").
- Tap targets >= 44 px; nothing overlaps problem/answer/controls/Robo; world celebrations stay under their limits (about 8 s with the slides; conga under 6.4 s).
- Robo never stands in or walks across a friend. The front picture (nearer-than-Robo redraw) does NOT include friends.
- Commit messages end with `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`. Run `npx vitest run` and `npm run build` before each commit.

## Review Focus

- A save from before this release (houses, no `friend` fields) loads untouched and gets move-ins on the next right answer (Task 1, Task 6).
- A corrupt or hand-edited save (a friend on a tree, one friend on two houses, an unknown name) is rejected exactly like a bad item is today, never crashes (Task 1).
- A house near the left or right edge: the friend stands on the side that keeps them inside x 0..270 (Task 1).
- OK pressed twice / a reload or rotation mid-prompt: never two friends in one house or one friend in two houses; the choice and the lit house survive a rotation (Task 5, Task 6).
- Reduce Motion on, or the blurred background: no friend animates, no friend in the blur (Task 3).

---

### Task 1: Friends in the world data (core)

**Files:**
- Modify: `src/core/world.ts`
- Test: `src/core/world.test.ts`

**Interfaces:**
- Produces (all in `src/core/world.ts`):
  - `FRIENDS = ['beep','boom','room'] as const`, `type FriendName`, `FRIEND_NAMES: Record<FriendName,string>`
  - `WorldItem` gains `friend?: FriendName`
  - `vacantHouses(items: readonly WorldItem[]): number[]` (indices into `items`, oldest first)
  - `homelessFriends(items: readonly WorldItem[]): FriendName[]` (in `FRIENDS` order)
  - `nextMoveIn(w: WorldState): { house: number; friends: FriendName[] } | null`
  - `moveIn(w: WorldState, house: number, friend: FriendName): WorldState` (returns `w` unchanged when `house` isn't a vacant house or `friend` isn't homeless)
  - `FRIEND_HALF_W = 9`; `friendSpot(house: WorldItem): { x: number; y: number }` (feet position)
  - `MOVE_IN_PROMPT = 'Who should move in?'`; `welcomeHome(f: FriendName): string`

- [ ] **Step 1:** Create branch `feat/friends-move-in` from `main` (the staged `.context/wip.md` change travels with it).
- [ ] **Step 2: Write failing tests** in `world.test.ts`: `vacantHouses` lists only houses without a friend, oldest first; `homelessFriends` of a world with Beep housed is `['boom','room']`; `nextMoveIn` is null with no houses, null when all three are housed, and `{house: <oldest vacant>, friends: <homeless>}` otherwise; `moveIn` sets the friend on that house only, and returns the same object for a non-house index, an already-housed house, or an already-housed friend; `friendSpot` is right of the house (`x > house.x`, `y === house.y + 3`) in the middle of the area, left of it (`x < house.x`) for a house at x 250 and the result is always within `x 0..AREA_W` (houses at x 12 and 258); `isValidWorld` rejects an unknown name, a friend on a `tree`, and the same friend on two houses, and accepts a world without any `friend` (a pre-release save); `welcomeHome('beep')` is `'Welcome home, Beep!'`.
- [ ] **Step 3: Run** `npx vitest run src/core/world.test.ts` — expect FAIL (missing exports).
- [ ] **Step 4: Implement** the interfaces above in `world.ts`. `friendSpot`: offset = `(26 + FRIEND_HALF_W) * depthScale(house.y)` (26 is the house half-width already used in `spot.ts`); right side unless `house.x + offset + FRIEND_HALF_W * depthScale(house.y) > AREA_W - 2`, else left. Extend `isValidItem` for `friend`.
- [ ] **Step 5: Run** the file's tests, then `npx vitest run` and `npm run build` — expect all PASS.
- [ ] **Step 6: Commit** `git add src/core/world.ts src/core/world.test.ts` — "core: friends live in houses (vacant/homeless derived, validated)".

### Task 2: Friend art

**Files:**
- Create: `src/ui/world/friends.ts`
- Test: `src/ui/world/friends.test.ts`

**Interfaces:**
- Consumes: `FriendName`, `ROBO_WORLD_H`, `FRIEND_HALF_W` from Task 1.
- Produces (`friends.ts`):
  - `type FriendMode = 'none' | 'stand' | 'wave'`
  - `friendSvg(name: FriendName, x: number, feetY: number, scale: number, pose: 'stand' | 'wave', delayS: number): string` — one `<g data-friend="<name>">` string in world units, feet at `(x, feetY)`, `ROBO_WORLD_H * scale` tall, centred on `x`. `'stand'` has no `animation`; `'wave'` has one (CSS keyframes inside the group's own `<style>`), started `delayS` seconds late.
  - `friendIcon(name: FriendName): string` — a standalone `<svg viewBox=…>` of the standing friend, for the tray buttons.
  - `prefersReducedMotion(): boolean` (`matchMedia('(prefers-reduced-motion: reduce)')`, false where missing).

- [ ] **Step 1: Write failing tests**: for each name, `friendSvg(name, 100, 200, 1, 'stand', 0)` contains `data-friend="<name>"` and no `animation`; `'wave'` contains `animation`; the `'wave'` string for two different `delayS` differs; `friendIcon` contains a `viewBox`; the three names produce three different pieces of art.
- [ ] **Step 2: Run** `npx vitest run src/ui/world/friends.test.ts` — expect FAIL.
- [ ] **Step 3: Implement** by importing the three files with `?raw`, taking only the robot (drop the white background `<rect>`, the ground line and Room's `ROBOT-START/END` wrapper), fitting each to its drawn bounds so all three are `ROBO_WORLD_H` tall (Beep's canvas is 560 tall, Room's viewBox starts at y 80), and thickening the outline so it reads at about 60 px tall (target on-screen width >= 1.5 px at door height; tune on the sheet). The wave is a small repeating motion of one raised arm per character, taken from the poses in `*-moves.svg` (Beep: claw; Boom: clamp; Room: hand), plus a little body motion in each character's own manner (roll lean, stomp, glide-bob); about 1.2 s loop.
- [ ] **Step 4: Gate — show the user a sheet.** Render a page in the visual companion with the three friends, standing and waving, at 40, 60 and 90 px tall beside a house at the same scale. Ask the user to approve the look before Task 3. Change the art until they do.
- [ ] **Step 5: Run** all tests and the build — PASS.
- [ ] **Step 6: Commit** `git add src/ui/world/friends.ts src/ui/world/friends.test.ts` — "world: Beep, Boom and Room drawn for the scene".

### Task 3: Friends in the scene, avoided by Robo

**Files:**
- Modify: `src/ui/world/scene.ts`, `src/ui/world/spot.ts`, `src/ui/world/background.ts`
- Test: `src/ui/world/scene.test.ts`, `src/ui/world/spot.test.ts`, `src/ui/world/background.test.ts`, `src/ui/world/front.test.ts`

**Interfaces:**
- Consumes: `friendSvg`, `FriendMode` (Task 2); `friendSpot`, `FRIEND_HALF_W` (Task 1).
- Produces:
  - `sceneSvg(items, opts?: { blur?; extent?; friends?: FriendMode })` — default `'stand'`. Each housed friend is drawn at `friendSpot(house)` with `itemScale` of that spot, sorted by its feet y after the house; `delayS` staggered by the friend's index (0, 0.4, 0.8).
  - `bg.focus(on: boolean, wave?: boolean)` — the sharp picture is drawn with `'wave'` only while `on && wave`, otherwise `'stand'`; the blurred one is always `'none'`; the sharp key includes the mode.
  - `chooseSpot` / `chooseLaneY` treat each housed friend as an obstacle of half-width `FRIEND_HALF_W` at `friendSpot`.
  - `frontSvg` is unchanged and still draws no friends.

- [ ] **Step 1: Write failing tests**: `sceneSvg` with a housed friend contains `data-friend` once at the spot beside the house and AFTER the house in the string; with `friends: 'none'` none; with `'wave'` an animation; a friend whose house is nearer than a tree sorts after the tree. `bg` with a housed friend: blurred picture has no `data-friend`; `focus(true, true)` makes the sharp picture animate; `focus(true, false)` and `focus(false)` do not. `chooseSpot` never returns a point within a friend's clearance (same helper as the house test); `chooseLaneY` counts a friend like an obstacle. `frontSvg` of a world whose friend is nearer than `feetY` has no `data-friend`.
- [ ] **Step 2: Run** the four test files — expect FAIL.
- [ ] **Step 3: Implement** as above in `scene.ts` (fold friends into the sorted draw list), `spot.ts` (extend the obstacle list), `background.ts` (`draw()` passes `friends: 'none'`; `drawSharp()` passes the mode).
- [ ] **Step 4: Run** `npx vitest run` and the build — PASS (existing scene/pick tests unchanged).
- [ ] **Step 5: Commit** `git add src/ui/world` — "world: friends in the scene; Robo keeps clear of them".

### Task 4: Extract the pick's world stage

**Files:**
- Create: `src/ui/world/stage.ts`
- Modify: `src/ui/world/pick.ts`
- Test: `src/ui/world/stage.test.ts`; `pick.test.ts` stays green untouched.

**Interfaces:**
- Produces `createWorldStage(items: WorldItem[], friends: FriendMode): WorldStage` with `el` (the full-screen root: sky/ground gradient, the fitted `frame` with its scene picture and overlay), `frame: HTMLElement`, `shade: HTMLElement`, `box(): {left; top; width; height}` (the current `worldFrame`), `setItems(items: WorldItem[]): void` (redraws the scene), `onLayout(fn: () => void): void` (called after every layout incl. resize), `destroy(): void`.

This is a pure refactor: move the frame, scene picture, `sceneExtent`/background-gradient `layout()` and resize listener out of `createPick` into the stage; `createPick` uses it and behaves identically (classes, `data-role`s, timing).

- [ ] **Step 1: Write** `stage.test.ts` (jsdom): the root contains a frame sized by `worldFrame`; `setItems` changes the scene picture's `src`; a window resize calls the `onLayout` callback; `destroy` removes the resize listener.
- [ ] **Step 2: Run** it — FAIL. **Step 3:** implement and switch `pick.ts` over. **Step 4:** `npx vitest run` (all, incl. `pick.test.ts`, `app.test.ts`) and the build — PASS.
- [ ] **Step 5: Commit** `git add src/ui/world` — "world: share the pick's stage".

### Task 5: The move-in prompt

**Files:**
- Create: `src/ui/world/movein.ts`
- Modify: `src/ui/world/world.css` (friend buttons; reuse `.pick`, `.pick-dim`, `.pick-zone`, `.pick-ok`, `.pick-bottom`)
- Test: `src/ui/world/movein.test.ts`

**Interfaces:**
- Consumes: `createWorldStage` (Task 4), `friendIcon` (Task 2), `MOVE_IN_PROMPT`, `welcomeHome`, `FRIEND_NAMES` (Task 1), `PICK_CHEER_MS` and the pick's Robo figure helpers.
- Produces:
  ```ts
  export interface MoveInDeps {
    items: WorldItem[]; house: number; friends: FriendName[];
    onMovedIn(friend: FriendName): void; // called once, on OK
    onDone(): void;                      // PICK_CHEER_MS after OK
  }
  export function createMoveIn(deps: MoveInDeps): { el: HTMLElement; destroy(): void };
  ```
  `data-role`s: root `movein` (`role="dialog"`, `aria-label="Move a friend in"`), `movein-friend` (with `data-friend`, `data-selected` when chosen), `movein-ok` (disabled until a friend is chosen), plus `pick-dim`/`pick-zone` around the house.

- [ ] **Step 1: Write failing tests** (mirror `pick.test.ts`): one `movein-friend` button per entry of `friends`, each with its name; Robo's words read `Who should move in?`; OK disabled until a button is tapped, switching friends moves `data-selected`; four `pick-dim` rectangles leave the house's box bright (the box spans the house's drawn extent, x +-30 and y -64..0 at its `itemScale`); OK calls `onMovedIn` exactly once even if pressed twice, shows `welcomeHome(<name>)`, draws the friend in the scene (`data-friend` appears), locks the buttons, and calls `onDone` after `PICK_CHEER_MS`; a window resize keeps the choice and the dim.
- [ ] **Step 2: Run** it — FAIL. **Step 3: Implement** `createMoveIn` on the stage: the tray holds one button per friend (picture from `friendIcon`, name below, >= 44 px) and OK; the shade is drawn by the stage's `onLayout` around the house's box; on OK call `deps.onMovedIn`, `stage.setItems` with the friend added (use `moveIn` from Task 1), set Robo's cheer, start the `onDone` timer. Destroy clears it.
- [ ] **Step 4:** `npx vitest run` and the build — PASS. **Step 5: Commit** `git add src/ui/world` — "world: the move-in prompt".

### Task 6: Wire it into the app

**Files:**
- Modify: `src/ui/app.ts`
- Test: `src/ui/app.test.ts`

**Interfaces:**
- Consumes: `nextMoveIn`, `moveIn` (Task 1), `createMoveIn` (Task 5), `bg.focus(on, wave)` (Task 3), `prefersReducedMotion` (Task 2).

Behaviour, riding what a pick already does (hold behind a playing moment, never under a Hint or after a Pass, a reload re-offers it):
- `pickOwed` becomes `picksOwed(...) > 0 || nextMoveIn(progress.world) !== null`.
- `startPick()` opens the item pick when `picksOwed(...) > 0`; otherwise it opens the move-in for `nextMoveIn(progress.world)` (new `startMoveIn()`), which saves progress with `moveIn(...)` in `onMovedIn` (`sound.pop()`, `showWorld()`), and closes through the same `closePick()` in `onDone`.
- After either overlay closes, if `nextMoveIn(progress.world)` is non-null, `startMoveIn()` opens straight away (so a house she just placed gets its prompt, and "repeat until the houses or friends run out" works); the pick's `onDone` does this.
- `playWorldMoment` calls `bg.focus(true, !prefersReducedMotion())`.

- [ ] **Step 1: Write failing tests** in `app.test.ts` (mirror its existing pick tests): a saved world with one vacant house and a right answer opens the move-in overlay (`[data-role="movein"]`) and no item pick; OK on Beep saves `friend: 'beep'` on that house and the overlay closes (after the cheer) when no more are owed; two vacant houses open two prompts in a row, the oldest house first, and the second offers only the two friends left; all three housed: no prompt on a right answer; a pick owed together with a move-in opens the pick first, and placing a house then opens the move-in; a pre-release save (houses without `friend`) opens the move-in on its first right answer; a Hint or Pass never opens it; a reload with the overlay open (new app on the saved state) offers the same house again.
- [ ] **Step 2:** run `npx vitest run src/ui/app.test.ts` — FAIL. **Step 3:** implement. **Step 4:** `npx vitest run` and the build — PASS.
- [ ] **Step 5: Commit** `git add src/ui/app.ts src/ui/app.test.ts` — "app: friends move in after a house (and into existing houses)".

### Task 7: Layout check and notes

**Files:**
- Modify: `.context/playwright/shots.mjs`, `.context/running.md`, `.context/wip.md`, `.context/decisions.md`

Add a `FRIENDS_ONLY=1` flow at the end of `shots.mjs` (skipped by the other `*_ONLY` flags, like the numbers flow) on `ipad102-p`, `ipad102-p-tab`, `ipad102-l-tab`, `ip15`, with fixtures in the same style as the world flow (progress v12, `world.items` with houses, `picksUsed` matching the day count so no pick is owed):
- **Move-in:** a world with two houses and no friends: the first right answer opens the prompt; assert three friend buttons >= 44 px inside the viewport, OK disabled, the house is not covered by any `pick-dim`, tapping a friend then OK saves that friend on the first house, the second prompt then offers two; screenshots `out/friends-<view>-movein[-2].png`; rotate mid-prompt and back: still fits, choice kept.
- **Waving:** a world with three housed friends (include a house at the far left and far right of the area): a 20-star walk, a conga (total 99) and a day celebration: every `data-friend` box inside the viewport, each shorter than a door at its depth, Robo's box overlapping none of them (sampled at 40% and 70%), the whole thing within the existing time limits; with `RM=1` nothing animates; the blurred background has no `data-friend`.

- [ ] **Step 1:** reinstall Playwright's Chromium in `/tmp/claude-1000/pw` as in `running.md` if gone; start the dev server (`PUBLISH_PORT=5173 npm run dev`).
- [ ] **Step 2:** write the flow; run `FRIENDS_ONLY=1 node shots.mjs` (not piped through `tail`) — expect exit 0; run `WORLD_ONLY=1` once to confirm the existing world flow still passes.
- [ ] **Step 3:** add `running.md` item 12 (the flow, its flags, screenshot names), a `decisions.md` entry (friends live on the house item; derived move-in; front picture excludes friends; move-in rides the pick machinery) and a `wip.md` resume note listing the iPad checks from the spec's last section.
- [ ] **Step 4: Commit** `git add .context/playwright/shots.mjs .context/running.md .context/wip.md .context/decisions.md` — "test: layout check for friends; notes".

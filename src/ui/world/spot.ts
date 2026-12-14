import { FRIEND_HALF_W, HOUSE_HALF_W, depthScale, friendSpot, robotUnits, type WorldItem, type WorldKind } from '../../core/world';

const HALF_WIDTH: Partial<Record<WorldKind, number>> = { house: HOUSE_HALF_W, tree: 20, bush: 22, lake: 42 };
const CENTRE_X = 135;

/** Everything Robo must keep clear of: each placed thing (never a mountain) and each housed friend, as a spot and a half-width at scale 1. */
const solid = (items: readonly WorldItem[]): { x: number; y: number; half: number }[] => [
  ...items.filter((i) => i.kind !== 'mountain').map((i) => ({ x: i.x, y: i.y, half: HALF_WIDTH[i.kind] ?? 0 })),
  ...items.filter((i) => i.friend !== undefined).map((i) => ({ ...friendSpot(i), half: FRIEND_HALF_W })),
];

/**
 * How many friends share a height on screen with Robo standing at feet y (his box y - robotUnits(y)..y against theirs, with a
 * unit to spare). The conga and the 20-star walk cross the whole screen at that depth and friends are not in the front picture,
 * so any shared height means Robo is drawn over a friend somewhere on the way.
 */
const friendsInBand = (items: readonly WorldItem[], y: number): number => items.filter((i) => {
  if (i.friend === undefined) return false;
  const f = friendSpot(i).y;
  return y - robotUnits(y) < f + 1 && f - robotUnits(f) - 1 < y;
}).length;

/** Where Robo's feet go: the emptiest patch of ground, preferring the nearer (lower) part of it. */
export function chooseSpot(items: readonly WorldItem[]): { x: number; y: number } {
  const obstacles = solid(items);
  let best = { x: CENTRE_X, y: 345 };
  let bestScore = -Infinity;
  let bestOff = Infinity;
  for (let y = 200; y <= 345; y += 10) {
    for (let x = 40; x <= 230; x += 10) {
      let clear = Infinity;
      for (const o of obstacles) {
        const half = o.half * depthScale(o.y);
        clear = Math.min(clear, Math.hypot(x - o.x, 1.5 * (y - o.y)) - half);
      }
      // A depth whose band holds a friend loses to any that doesn't (worlds without friends score as before).
      const score = Math.min(clear, 60) + 0.05 * y - 1000 * friendsInBand(items, y);
      const off = Math.abs(x - CENTRE_X);
      if (score > bestScore || (score === bestScore && off < bestOff)) {
        best = { x, y }; bestScore = score; bestOff = off;
      }
    }
  }
  return best;
}

/** The feet y of the clearest horizontal band, for the conga line. */
export function chooseLaneY(items: readonly WorldItem[]): number {
  const obstacles = solid(items);
  let bestY = 345;
  let bestCount = Infinity;
  for (let y = 345; y >= 200; y -= 5) { // larger y first, so ties keep the larger y
    const count = obstacles.filter((o) => Math.abs(o.y - y) < 20).length + 100 * friendsInBand(items, y);
    if (count < bestCount) { bestCount = count; bestY = y; }
  }
  return bestY;
}

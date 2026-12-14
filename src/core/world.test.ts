import { mulberry32 } from './rng';
import { AREA_H, AREA_W, CHEER_LINES, HORIZON_Y, KINDS, PLACE_PROMPT, depthScale, ROBO_WORLD_H, HOUSE_DOOR_H, robotUnits, initialWorld, pickCheer, pickPrompt, snapPlacement, zoneOf, isValidWorld, repairWorld, makeOffer, picksOwed, placeItem, FRIENDS, FRIEND_NAMES, FRIEND_HALF_W, MOVE_IN_PROMPT, vacantHouses, homelessFriends, nextMoveIn, moveIn, friendSpot, welcomeHome, type WorldItem, type WorldState } from './world';

const empty = initialWorld();

test('constants', () => {
  expect([AREA_W, AREA_H, HORIZON_Y]).toEqual([270, 360, 90]);
  expect(KINDS).toEqual(['tree', 'bush', 'mountain', 'lake', 'house']);
});

test('a pick is owed on day 1 and every 3 days after, less the picks used', () => {
  expect(picksOwed(0, empty)).toBe(0);
  expect(picksOwed(1, empty)).toBe(1); // the first one is owed on day 1
  expect(picksOwed(3, { ...empty, picksUsed: 1 })).toBe(0);
  expect(picksOwed(4, { ...empty, picksUsed: 1 })).toBe(1);
  expect(picksOwed(7, { ...empty, picksUsed: 2 })).toBe(1);
});

test('an offer is 3 distinct valid kinds, and every kind shows up over many seeds', () => {
  const seen = new Set<string>();
  for (let n = 1; n <= 200; n++) {
    const offer = makeOffer(mulberry32(n));
    expect(offer).toHaveLength(3);
    expect(new Set(offer).size).toBe(3);
    for (const k of offer) { expect(KINDS).toContain(k); seen.add(k); }
  }
  expect(seen.size).toBe(KINDS.length);
});

test('placing an item adds it, uses a pick and clears the offer, without mutating the input', () => {
  const w: WorldState = { items: [], picksUsed: 2, offer: ['tree', 'bush', 'lake'] };
  const copy = structuredClone(w);
  const out = placeItem(w, { kind: 'tree', area: 0, x: 10, y: 100 });
  expect(out).toEqual({ items: [{ kind: 'tree', area: 0, x: 10, y: 100 }], picksUsed: 3, offer: null });
  expect(w).toEqual(copy);
});

test('a good world is valid', () => {
  expect(isValidWorld(initialWorld())).toBe(true);
  expect(isValidWorld({ items: [{ kind: 'mountain', area: 0, x: 270, y: 90 }, { kind: 'lake', area: 0, x: 0, y: 360 }], picksUsed: 2, offer: ['tree', 'bush', 'house'] })).toBe(true);
});

const item = (o: object) => ({ kind: 'tree', area: 0, x: 50, y: 150, ...o });
test.each([
  ['unknown kind', { ...empty, items: [item({ kind: 'dragon' })] }],
  ['mountain below the horizon', { ...empty, items: [item({ kind: 'mountain', y: 120 })] }],
  ['y above the horizon', { ...empty, items: [item({ y: 89 })] }],
  ['y below the area', { ...empty, items: [item({ y: 361 })] }],
  ['x out of range', { ...empty, items: [item({ x: -1 })] }],
  ['bad area', { ...empty, items: [item({ area: -1 })] }],
  ['two-kind offer', { ...empty, offer: ['tree', 'bush'] }],
  ['duplicate offer', { ...empty, offer: ['tree', 'tree', 'bush'] }],
  ['unknown kind in offer', { ...empty, offer: ['tree', 'bush', 'dragon'] }],
  ['negative picksUsed', { ...empty, picksUsed: -1 }],
  ['fractional picksUsed', { ...empty, picksUsed: 1.5 }],
  ['items not an array', { ...empty, items: null }],
  ['not an object', null],
])('rejects %s', (_, w) => expect(isValidWorld(w)).toBe(false));

test('makeOffer draws from rng exactly three times', () => {
  let n = 0;
  makeOffer(() => { n++; return 0.5; });
  expect(n).toBe(3);
});

test('zones', () => {
  expect(zoneOf('mountain')).toEqual({ x0: 40, x1: 230, y0: 42, y1: 102 });
  expect(zoneOf('tree')).toEqual({ x0: 12, x1: 258, y0: 102, y1: 360 });
  expect(zoneOf('bush')).toEqual(zoneOf('tree'));
  expect(zoneOf('house')).toEqual(zoneOf('tree'));
  expect(zoneOf('lake')).toEqual({ x0: 30, x1: 240, y0: 135, y1: 360 });
});

test('snapPlacement enforces zones and puts mountains on the horizon', () => {
  expect(snapPlacement('mountain', 120, 70)).toEqual({ x: 120, y: 90 });
  expect(snapPlacement('mountain', 120, 200)).toBeNull();
  expect(snapPlacement('tree', 120, 70)).toBeNull();
  expect(snapPlacement('tree', 120, 200)).toEqual({ x: 120, y: 200 });
  expect(snapPlacement('tree', 5, 200)).toBeNull();
  expect(snapPlacement('lake', 120, 110)).toBeNull();
  expect(snapPlacement('lake', 120, 200)).toEqual({ x: 120, y: 200 });
});

test('depthScale grows with y', () => {
  expect(depthScale(90)).toBe(0.4);
  expect(depthScale(360)).toBe(1.15);
  for (let y = 90; y < 360; y += 10) expect(depthScale(y + 10)).toBeGreaterThan(depthScale(y));
});

test('pickCheer never repeats the last line and covers all six', () => {
  expect(CHEER_LINES).toEqual(["That's awesome!", 'That looks great!', 'Cool!', "It's perfect!", 'I love it!', 'Wow!']);
  const seen = new Set<string>();
  let last: string | null = null;
  for (let n = 1; n <= 500; n++) {
    const c = pickCheer(last, mulberry32(n));
    expect(c).not.toBe(last);
    seen.add(c);
    last = c;
  }
  expect(seen.size).toBe(6);
});

test('prompts', () => {
  expect(pickPrompt(4)).toBe("4 days of math! Let's add something to our world!");
  expect(pickPrompt(1)).toBe("1 day of math! Let's add something to our world!");
  expect(PLACE_PROMPT).toBe('Tap where it goes!');
});

test.each(KINDS)('%s: a non-finite tap is no placement', (kind) => {
  for (const bad of [NaN, Infinity, -Infinity]) {
    expect(snapPlacement(kind, bad, 150)).toBeNull();
    expect(snapPlacement(kind, 100, bad)).toBeNull();
  }
});

test('repairWorld nulls a bad offer, leaves a good one, and never touches the rest', () => {
  const w = { items: [], picksUsed: 1, offer: ['tree', 'tree', 'bush'] };
  expect(repairWorld(w)).toEqual({ ...w, offer: null });
  const good = { items: [], picksUsed: 1, offer: ['tree', 'bush', 'house'] };
  expect(repairWorld(good)).toBe(good);
  expect(repairWorld(null)).toBeNull();
  expect(repairWorld({ ...w, items: null })).toEqual({ ...w, items: null, offer: null });
});

test('Robo is smaller than a house door at every depth', () => {
  expect(ROBO_WORLD_H).toBeLessThan(HOUSE_DOOR_H);
  expect(robotUnits(HORIZON_Y)).toBeCloseTo(24 * 0.4);
  expect(robotUnits(AREA_H)).toBeCloseTo(24 * depthScale(AREA_H));
  for (const y of [110, 200, 300, 360]) expect(robotUnits(y)).toBeLessThan(HOUSE_DOOR_H * depthScale(y));
});

describe('friends', () => {
  const house = (x: number, y: number, friend?: WorldItem['friend']): WorldItem => ({ kind: 'house', area: 0, x, y, ...(friend ? { friend } : {}) });
  const tree: WorldItem = { kind: 'tree', area: 0, x: 50, y: 200 };
  const world = (items: WorldItem[]): WorldState => ({ items, picksUsed: items.length, offer: null });

  test('names', () => {
    expect(FRIENDS).toEqual(['beep', 'boom', 'room']);
    expect(FRIEND_NAMES).toEqual({ beep: 'Beep', boom: 'Boom', room: 'Room' });
    expect(MOVE_IN_PROMPT).toBe('Who should move in?');
    expect(welcomeHome('beep')).toBe('Welcome home, Beep!');
  });

  test('vacantHouses lists houses without a friend, oldest first', () => {
    expect(vacantHouses([house(10, 200, 'beep'), tree, house(20, 210), house(30, 220)])).toEqual([2, 3]);
  });

  test('homelessFriends', () => {
    expect(homelessFriends([house(10, 200, 'beep'), house(20, 210)])).toEqual(['boom', 'room']);
    expect(homelessFriends([])).toEqual(['beep', 'boom', 'room']);
  });

  test('nextMoveIn', () => {
    expect(nextMoveIn(world([tree]))).toBeNull();
    expect(nextMoveIn(world([house(1, 200, 'beep'), house(2, 200, 'boom'), house(3, 200, 'room'), house(4, 200)]))).toBeNull();
    expect(nextMoveIn(world([house(1, 200, 'beep'), tree, house(2, 200), house(3, 200)]))).toEqual({ house: 2, friends: ['boom', 'room'] });
  });

  test('moveIn sets the friend on that house only', () => {
    const w = world([house(1, 200), house(2, 200)]);
    const n = moveIn(w, 1, 'boom');
    expect(n.items[1].friend).toBe('boom');
    expect(n.items[0].friend).toBeUndefined();
    expect(w.items[1].friend).toBeUndefined();
  });

  test('moveIn ignores bad requests', () => {
    const w = world([tree, house(1, 200, 'beep'), house(2, 200)]);
    expect(moveIn(w, 0, 'boom')).toBe(w);
    expect(moveIn(w, 1, 'boom')).toBe(w);
    expect(moveIn(w, 2, 'beep')).toBe(w);
    expect(moveIn(w, 9, 'boom')).toBe(w);
  });

  test('friendSpot: right in the middle, left near the right edge, always inside the area', () => {
    const mid = house(100, 200);
    expect(friendSpot(mid).x).toBeGreaterThan(mid.x);
    expect(friendSpot(mid).y).toBe(203);
    const edge = house(250, 200);
    expect(friendSpot(edge).x).toBeLessThan(edge.x);
    for (const x of [12, 258]) for (const y of [102, 200, 360]) {
      const h = house(x, y), s = friendSpot(h), r = FRIEND_HALF_W * depthScale(y);
      expect(s.y).toBe(Math.min(y + 3, AREA_H));
      expect(s.x - r).toBeGreaterThanOrEqual(0);
      expect(s.x + r).toBeLessThanOrEqual(AREA_W);
    }
  });

  test('friendSpot: feet stay inside the picture for a house at the bottom, and sit 3 below a mid-area house', () => {
    expect(friendSpot(house(100, 360)).y).toBeLessThanOrEqual(AREA_H);
    expect(friendSpot(house(100, 250)).y).toBe(253);
  });

  test('validation', () => {
    expect(isValidWorld(world([house(1, 200), tree]))).toBe(true);
    expect(isValidWorld(world([house(1, 200, 'beep'), house(2, 200, 'room')]))).toBe(true);
    expect(isValidWorld(world([{ ...house(1, 200), friend: 'zed' } as unknown as WorldItem]))).toBe(false);
    expect(isValidWorld(world([{ ...tree, friend: 'beep' }]))).toBe(false);
    expect(isValidWorld(world([house(1, 200, 'beep'), house(2, 200, 'beep')]))).toBe(false);
  });
});

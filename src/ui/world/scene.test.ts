// @vitest-environment jsdom
import { KINDS, depthScale, friendSpot, type WorldItem } from '../../core/world';
import { drawKind, KIND_NAMES } from './kinds';
import { frontSvg, sceneExtent, sceneSvg, svgDataUri, SKY_TOP, SKY_LOW, GROUND } from './scene';

const parse = (s: string) => new DOMParser().parseFromString(s, 'image/svg+xml');
const it = (kind: WorldItem['kind'], x: number, y: number): WorldItem => ({ kind, area: 0, x, y });
const kindsIn = (s: string) => [...parse(s).querySelectorAll('g[data-kind]')];

test('an empty world still has sky, ground from the horizon, and the sun', () => {
  const d = parse(sceneSvg([]));
  expect(d.querySelector('parsererror')).toBeNull();
  expect(d.documentElement.getAttribute('viewBox')).toBe('0 0 270 360');
  expect(sceneSvg([])).toContain(SKY_TOP);
  expect(sceneSvg([])).toContain(SKY_LOW);
  const ground = [...d.querySelectorAll('rect')].find((r) => r.getAttribute('fill') === GROUND)!;
  expect(ground.getAttribute('y')).toBe('90');
  const sun = d.querySelector('circle')!;
  expect([sun.getAttribute('cx'), sun.getAttribute('cy')]).toEqual(['226', '26']);
});

test('items are drawn far to near, ties keep placement order', () => {
  const g = kindsIn(sceneSvg([it('tree', 50, 300), it('tree', 60, 120), it('bush', 10, 200), it('house', 20, 200)]));
  expect(g.map((e) => e.getAttribute('data-y'))).toEqual(['120', '200', '200', '300']);
  expect(g.map((e) => e.getAttribute('data-kind')).slice(1, 3)).toEqual(['bush', 'house']);
});

test('a placed mountain sits on the horizon at scale .9, behind the hills', () => {
  const svg = sceneSvg([it('tree', 50, 120), it('mountain', 100, 90)]);
  const m = kindsIn(svg).find((e) => e.getAttribute('data-kind') === 'mountain')!;
  expect(m.getAttribute('data-y')).toBe('90');
  expect(m.getAttribute('transform')).toBe('translate(100 90) scale(0.9)');
  expect(svg.indexOf('data-kind="mountain"')).toBeLessThan(svg.indexOf('#c4e3ad'));
  expect(svg.indexOf('data-kind="tree"')).toBeGreaterThan(svg.lastIndexOf('#c4e3ad'));
});

test('item scale grows with y', () => {
  const sc = (s: string) => Number(/scale\(([\d.]+)\)/.exec(s)![1]);
  const [a, b] = kindsIn(sceneSvg([it('tree', 50, 120), it('tree', 50, 300)])).map((e) => sc(e.getAttribute('transform')!));
  expect(a).toBeLessThan(b);
  expect(a).toBeCloseTo(depthScale(120), 3);
});

test('blur is baked in only when asked for', () => {
  const d = parse(sceneSvg([], { blur: 2 }));
  expect(d.querySelector('feGaussianBlur')!.getAttribute('stdDeviation')).toBe('2');
  expect(d.querySelector('g[filter="url(#bl)"]')).not.toBeNull();
  const plain = sceneSvg([]);
  expect(plain).not.toContain('feGaussianBlur');
  expect(plain).not.toContain('filter=');
});

test('svgDataUri round-trips', () => {
  const s = sceneSvg([it('lake', 100, 200)]);
  const u = svgDataUri(s);
  expect(u.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
  expect(decodeURIComponent(u.slice('data:image/svg+xml;charset=utf-8,'.length))).toBe(s);
});

test('all five kinds draw and have names', () => {
  for (const k of KINDS) {
    expect(drawKind(k, 10, 100, 1).length).toBeGreaterThan(20);
    expect(KIND_NAMES[k].length).toBeGreaterThan(0);
  }
  expect(KIND_NAMES.house).toBe('House');
});

test('an empty world has no mountains (she adds those) but keeps its hills', () => {
  const svg = sceneSvg([]);
  expect(svg).not.toContain('data-kind="mountain"');
  expect(kindsIn(svg).filter((e) => e.getAttribute('data-kind') === 'mountain')).toHaveLength(0);
  expect(svg).toContain('#c4e3ad');
});

test('the starting hills sit fully inside the picture, so none is cut off at its edges', () => {
  const hills = [...sceneSvg([]).matchAll(/<path d="M(-?[\d.]+) [\d.]+ Q[\d.]+ [\d.-]+ (-?[\d.]+) [\d.]+ Z" fill="#(?:c4e3ad|b5dc9c)"/g)];
  expect(hills).toHaveLength(3);
  for (const m of hills) {
    expect(Number(m[1])).toBeGreaterThanOrEqual(0);
    expect(Number(m[2])).toBeLessThanOrEqual(270);
  }
});

test('sceneExtent: the picture spans the screen and shows the area exactly where the frame is', () => {
  // A 607.5px-wide frame (2.25px per unit) centred on a 1080px screen: 236.25px each side.
  const s = sceneExtent(236.25, 607.5, 1080);
  expect(s.left).toBe(-236.25);
  expect(s.width).toBe(1080);
  expect(s.extent.x0).toBeCloseTo(-105, 5);
  expect(s.extent.x1).toBeCloseTo(375, 5);
  // Frame as wide as the screen: just the area.
  expect(sceneExtent(0, 810, 810).extent).toEqual({ x0: 0, x1: 270 });
});

test('a wider scene carries the sky, ground and hills out to its edges (none cut off in the middle)', () => {
  const svg = sceneSvg([], { extent: { x0: -105, x1: 375 } });
  expect(svg).toContain('viewBox="-105 0 480 360"');
  expect(svg).toContain('<rect x="-105" width="480"');
  const starts = [...svg.matchAll(/<path d="M(-?[\d.]+) [\d.]+ Q-?[\d.]+ -?[\d.]+ (-?[\d.]+) [\d.]+ Z" fill="#(?:c4e3ad|b5dc9c)"/g)].map((m) => [Number(m[1]), Number(m[2])]);
  expect(Math.min(...starts.map((h) => h[0]))).toBeLessThanOrEqual(-105); // runs off the left edge
  expect(Math.max(...starts.map((h) => h[1]))).toBeGreaterThanOrEqual(375); // and the right
});

test('the house has a door 28 tall', () => {
  expect(drawKind('house', 0, 0, 1)).toMatch(/<rect[^>]*height="28"/);
});

describe('frontSvg: only what stands nearer than Robo\'s feet', () => {
  const items = [it('tree', 50, 120), it('bush', 60, 200), it('house', 70, 201), it('tree', 80, 300), it('mountain', 90, 250)];
  const extent = { x0: 0, x1: 270 };
  test('draws items with y strictly greater than feetY, never mountains', () => {
    const g = kindsIn(frontSvg(items, 200, { extent }));
    expect(g.map((e) => e.getAttribute('data-y'))).toEqual(['201', '300']);
    expect(g.map((e) => e.getAttribute('data-kind'))).not.toContain('mountain');
  });
  test('same viewBox as sceneSvg and the same drawing per item; no sky or ground', () => {
    const wide = { x0: -40, x1: 310 };
    const front = frontSvg(items, 200, { extent: wide });
    const d = parse(front);
    expect(d.documentElement.getAttribute('viewBox')).toBe(parse(sceneSvg(items, { extent: wide })).documentElement.getAttribute('viewBox'));
    expect(d.querySelector('rect[fill="url(#sky)"]')).toBeNull();
    expect(d.querySelector('linearGradient')).toBeNull();
    expect(front).not.toContain(SKY_TOP);
    expect(front).not.toContain(GROUND);
    const full = kindsIn(sceneSvg(items, { extent: wide })).find((e) => e.getAttribute('data-y') === '300')!;
    expect(kindsIn(front).find((e) => e.getAttribute('data-y') === '300')!.outerHTML).toBe(full.outerHTML);
  });
  test('nothing nearer still gives a valid svg', () => {
    const d = parse(frontSvg(items, 400, { extent }));
    expect(d.querySelector('parsererror')).toBeNull();
    expect(kindsIn(frontSvg(items, 400, { extent }))).toHaveLength(0);
  });
});

describe('sceneSvg: friends beside their houses', () => {
  const home: WorldItem = { kind: 'house', area: 0, x: 100, y: 300, friend: 'boom' };
  const pos = (svg: string, sel: string) => svg.indexOf(sel);
  test('a housed friend is drawn once, beside the house and after it', () => {
    const svg = sceneSvg([home]);
    expect(svg.match(/data-friend="boom"/g)).toHaveLength(1);
    expect(pos(svg, 'data-friend')).toBeGreaterThan(pos(svg, 'data-kind="house"'));
    const spot = friendSpot(home);
    const g = parse(svg).querySelector('g[data-friend] > svg')!;
    expect(+g.getAttribute('x')! + +g.getAttribute('width')! / 2).toBeCloseTo(spot.x, 1);
    expect(+g.getAttribute('y')! + +g.getAttribute('height')!).toBeCloseTo(spot.y, 1);
  });
  test('a friend clamped to the same depth as a bottom house is still drawn after it', () => {
    const low: WorldItem = { kind: 'house', area: 0, x: 100, y: 360, friend: 'boom' };
    expect(friendSpot(low).y).toBe(360);
    const svg = sceneSvg([low]);
    expect(pos(svg, 'data-friend')).toBeGreaterThan(pos(svg, 'data-kind="house"'));
  });
  test("friends: 'none' draws none; 'wave' animates; 'stand' (the default) does not", () => {
    expect(sceneSvg([home], { friends: 'none' })).not.toContain('data-friend');
    expect(sceneSvg([home], { friends: 'wave' })).toContain('animation');
    expect(sceneSvg([home], { friends: 'stand' })).not.toContain('animation');
    expect(sceneSvg([home])).toContain('data-friend');
    expect(sceneSvg([home])).not.toContain('animation');
  });
  test('a friend whose house is nearer than a tree sorts after the tree', () => {
    const svg = sceneSvg([it('tree', 50, 250), home]);
    expect(pos(svg, 'data-friend')).toBeGreaterThan(pos(svg, 'data-kind="tree"'));
  });
  test('a tree standing between the house and the friend\'s feet is drawn before the friend', () => {
    const svg = sceneSvg([home, it('tree', 50, 302)]);
    expect(pos(svg, 'data-friend')).toBeGreaterThan(pos(svg, 'data-kind="tree"'));
  });
  test('frontSvg draws no friends', () => {
    expect(frontSvg([home], 100, { extent: { x0: 0, x1: 270 } })).not.toContain('data-friend');
  });
});

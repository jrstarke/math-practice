// @vitest-environment jsdom
import { AREA_H, AREA_W, MOVE_IN_PROMPT, welcomeHome, type FriendName, type WorldItem } from '../../core/world';
import { worldFrame } from './frame';
import { createMoveIn, type MoveInDeps } from './movein';
import { PICK_CHEER_MS } from './pick';
import { itemScale } from './scene';

const HOUSE: WorldItem = { kind: 'house', area: 0, x: 140, y: 240 };
const ITEMS: WorldItem[] = [{ kind: 'tree', area: 0, x: 60, y: 200 }, HOUSE];

function size(w: number, h: number): void {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: w });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: h });
}

function setup(over: Partial<MoveInDeps> = {}) {
  const onMovedIn = vi.fn<(friend: FriendName) => void>();
  const onDone = vi.fn();
  const deps: MoveInDeps = { items: ITEMS, house: 1, friends: ['beep', 'boom', 'room'], onMovedIn, onDone, ...over };
  const view = createMoveIn(deps);
  document.body.append(view.el);
  const q = (sel: string) => view.el.querySelector<HTMLElement>(sel);
  const down = (target: Element) => target.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
  const buttons = () => [...view.el.querySelectorAll<HTMLButtonElement>('[data-role="movein-friend"]')];
  const choose = (f: FriendName) => down(q(`[data-role="movein-friend"][data-friend="${f}"]`)!);
  const ok = () => down(q('[data-role="movein-ok"]')!);
  const okDisabled = () => (q('[data-role="movein-ok"]') as HTMLButtonElement).disabled;
  const words = () => q('[data-role="movein-words"]')!.textContent;
  const selected = () => buttons().filter((b) => b.hasAttribute('data-selected')).map((b) => b.dataset.friend);
  const scene = () => {
    const src = q('.pick-scene')!.getAttribute('src') ?? '';
    return decodeURIComponent(src.slice(src.indexOf(',') + 1));
  };
  const dims = () => [...view.el.querySelectorAll<HTMLElement>('[data-role="pick-dim"]')]
    .map((d) => ({ l: parseFloat(d.style.left), t: parseFloat(d.style.top), w: parseFloat(d.style.width), h: parseFloat(d.style.height) }));
  return { view, deps, onMovedIn, onDone, q, buttons, choose, ok, okDisabled, words, selected, scene, dims };
}

/** The house's drawn extent on screen, padded by 2 world units on every side: x ±30 and y -64..0 at its itemScale. */
function houseBox(house: WorldItem) {
  const b = worldFrame(window.innerWidth, window.innerHeight);
  const s = itemScale(house), sx = b.width / AREA_W, sy = b.height / AREA_H;
  return {
    l: b.left + (house.x - 30 * s - 2) * sx, r: b.left + (house.x + 30 * s + 2) * sx,
    t: b.top + (house.y - 64 * s - 2) * sy, b: b.top + (house.y + 2) * sy,
  };
}

/** The four dims tile the screen around exactly the house's box. */
function expectHole(dims: Array<{ l: number; t: number; w: number; h: number }>, house: WorldItem) {
  const h = houseBox(house);
  const vw = window.innerWidth, vh = window.innerHeight;
  expect(dims).toHaveLength(4);
  const [above, below, left, right] = dims;
  expect(above.l).toBe(0); expect(above.t).toBe(0); expect(above.w).toBe(vw); expect(above.h).toBeCloseTo(h.t, 5);
  expect(below.t).toBeCloseTo(h.b, 5); expect(below.w).toBe(vw); expect(below.h).toBeCloseTo(vh - h.b, 5);
  expect(left.l).toBe(0); expect(left.t).toBeCloseTo(h.t, 5); expect(left.w).toBeCloseTo(h.l, 5); expect(left.h).toBeCloseTo(h.b - h.t, 5);
  expect(right.l).toBeCloseTo(h.r, 5); expect(right.w).toBeCloseTo(vw - h.r, 5); expect(right.h).toBeCloseTo(h.b - h.t, 5);
}

beforeEach(() => { vi.useFakeTimers(); document.body.innerHTML = ''; size(1024, 768); });
afterEach(() => { vi.useRealTimers(); });

test('opens as a dialog: Robo asks who, one button per homeless friend with its picture and name, OK disabled', () => {
  const t = setup({ friends: ['boom', 'room'] });
  expect(t.view.el.dataset.role).toBe('movein');
  expect(t.view.el.getAttribute('role')).toBe('dialog');
  expect(t.view.el.getAttribute('aria-label')).toBe('Move a friend in');
  expect(t.words()).toBe(MOVE_IN_PROMPT);
  expect(t.words()).toBe('Who should move in?');
  expect(t.buttons().map((b) => b.dataset.friend)).toEqual(['boom', 'room']);
  expect(t.buttons().map((b) => b.textContent)).toEqual(['Boom', 'Room']);
  expect(t.buttons().every((b) => b.querySelector('svg'))).toBe(true);
  expect(t.selected()).toEqual([]);
  expect(t.okDisabled()).toBe(true);
});

test('the house is lit from the start: four dims around its drawn extent, and the zone outline on it', () => {
  const t = setup();
  expectHole(t.dims(), HOUSE);
  const z = t.q('[data-role="pick-zone"]')!;
  const h = houseBox(HOUSE);
  expect(parseFloat(z.style.left)).toBeCloseTo(h.l, 5);
  expect(parseFloat(z.style.width)).toBeCloseTo(h.r - h.l, 5);
});

test('the dim follows whichever item is the house', () => {
  const far: WorldItem = { kind: 'house', area: 0, x: 40, y: 320 };
  const t = setup({ items: [HOUSE, far], house: 1 });
  expectHole(t.dims(), far);
});

test('tapping a friend selects it and enables OK; tapping another moves the selection', () => {
  const t = setup();
  t.choose('boom');
  expect(t.selected()).toEqual(['boom']);
  expect(t.okDisabled()).toBe(false);
  t.choose('beep');
  expect(t.selected()).toEqual(['beep']);
  expect(t.okDisabled()).toBe(false);
});

test('OK before a choice does nothing', () => {
  const t = setup();
  t.ok();
  expect(t.onMovedIn).not.toHaveBeenCalled();
  vi.advanceTimersByTime(PICK_CHEER_MS * 2);
  expect(t.onDone).not.toHaveBeenCalled();
});

test('OK moves the friend in once (even on a double tap), welcomes them, draws them, then onDone after PICK_CHEER_MS', () => {
  const t = setup();
  expect(t.scene()).toContain('data-kind="house"');
  expect(t.scene()).not.toContain('data-friend');
  t.choose('room');
  t.ok();
  t.ok();
  expect(t.onMovedIn).toHaveBeenCalledTimes(1);
  expect(t.onMovedIn).toHaveBeenCalledWith('room');
  expect(t.words()).toBe(welcomeHome('room'));
  expect(t.scene()).toContain('data-friend="room"');
  const fig = t.q('.robo-figure')!;
  expect([fig.dataset.light, fig.dataset.mouth, fig.dataset.arms]).toEqual(['green', 'smile', 'up']);
  vi.advanceTimersByTime(PICK_CHEER_MS - 1);
  expect(t.onDone).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(t.onDone).toHaveBeenCalledTimes(1);
  vi.advanceTimersByTime(PICK_CHEER_MS * 2);
  expect(t.onDone).toHaveBeenCalledTimes(1);
});

test('after OK the buttons are locked, the dim is gone (the friend stands beside the house) and stays gone on a resize', () => {
  const t = setup();
  t.choose('beep');
  t.ok();
  expect(t.view.el.hasAttribute('data-locked')).toBe(true);
  expect(t.buttons().every((b) => b.disabled)).toBe(true);
  expect(t.okDisabled()).toBe(true);
  t.choose('boom');
  expect(t.selected()).toEqual(['beep']);
  expect(t.dims()).toHaveLength(0);
  window.dispatchEvent(new Event('resize'));
  expect(t.dims()).toHaveLength(0);
  expect(t.q('[data-role="pick-zone"]')).toBeNull();
  t.ok();
  expect(t.onMovedIn).toHaveBeenCalledTimes(1);
});

test('a rotation keeps the choice and re-fits the dim to the new frame', () => {
  const t = setup();
  t.choose('boom');
  size(393, 852);
  window.dispatchEvent(new Event('resize'));
  expect(t.selected()).toEqual(['boom']);
  expect(t.okDisabled()).toBe(false);
  expectHole(t.dims(), HOUSE);
  t.ok();
  expect(t.onMovedIn).toHaveBeenCalledWith('boom');
});

test('destroy before the timer means onDone never fires', () => {
  const t = setup();
  t.choose('beep');
  t.ok();
  t.view.destroy();
  vi.advanceTimersByTime(PICK_CHEER_MS * 2);
  expect(t.onDone).not.toHaveBeenCalled();
});

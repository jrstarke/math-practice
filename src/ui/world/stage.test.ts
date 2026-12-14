// @vitest-environment jsdom
import { createWorldStage } from './stage';
import { worldFrame } from './frame';
import { sceneExtent } from './scene';
import { AREA_W } from '../../core/world';

beforeEach(() => { document.body.innerHTML = ''; });

test('the root holds a frame sized by worldFrame, with the scene picture and a shade layer', () => {
  const s = createWorldStage([], 'stand');
  const b = worldFrame(window.innerWidth, window.innerHeight);
  expect(s.el.contains(s.frame)).toBe(true);
  expect(s.el.contains(s.shade)).toBe(true);
  expect(s.frame.style.left).toBe(`${b.left}px`);
  expect(s.frame.style.width).toBe(`${b.width}px`);
  expect(s.frame.style.height).toBe(`${b.height}px`);
  expect(s.box()).toEqual(b);
  expect(s.frame.querySelector('img')).not.toBeNull();
  s.destroy();
});

test('setItems redraws the scene picture', () => {
  const s = createWorldStage([], 'stand');
  const img = s.frame.querySelector('img')!;
  s.setItems([{ kind: 'tree', area: 0, x: 100, y: 200 }]);
  const after = img.src;
  expect(after).toContain('data:');
  s.setItems([]);
  expect(img.src).not.toBe(after);
  s.destroy();
});

test('a window resize calls onLayout; destroy stops listening', () => {
  const s = createWorldStage([], 'stand');
  const fn = vi.fn();
  s.onLayout(fn);
  window.dispatchEvent(new Event('resize'));
  expect(fn).toHaveBeenCalledTimes(1);
  s.destroy();
  window.dispatchEvent(new Event('resize'));
  expect(fn).toHaveBeenCalledTimes(1);
});

test('the scene picture is drawn at once, even where the picture spans just the area', () => {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 844 });
  const b = worldFrame(390, 844);
  expect(sceneExtent(b.left, b.width, 390).extent).toEqual({ x0: 0, x1: AREA_W });
  const s = createWorldStage([{ kind: 'tree', area: 0, x: 100, y: 200 }], 'stand');
  expect(s.frame.querySelector('img')!.getAttribute('src')).toContain('data:image/svg+xml');
  s.destroy();
});

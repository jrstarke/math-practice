// @vitest-environment jsdom
import { createWorldStage } from './stage';
import { worldFrame } from './frame';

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

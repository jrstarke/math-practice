// @vitest-environment jsdom
import { defaultProgress } from '../core/progress';
import { createDebugPanel, debugRows } from './debugPanel';

test('rows show each ladder and the version', () => {
  const p = { ...defaultProgress(), addition: { ...defaultProgress().addition, level: 4 } };
  const rows = Object.fromEntries(debugRows(p, 'v1'));
  expect(rows['Version']).toBe('v1');
  expect(rows['Addition']).toBe('level 4');
  expect(rows['Multiplication']).toContain('not unlocked');
  expect(rows['Shapes (+ / −)']).toBe('stage 1 / 1');
  expect(rows['Blocks (+ / −)']).toBe('stage 1 / 1');
});

test('copy sends the whole progress JSON and reports it', async () => {
  const p = defaultProgress();
  const copy = vi.fn().mockResolvedValue(true);
  const panel = createDebugPanel(p, undefined, copy);
  await panel.doCopy();
  expect(copy).toHaveBeenCalledWith(JSON.stringify(p));
  expect(panel.el.textContent).toContain('Copied!');
});

test('a refused copy says so', async () => {
  const panel = createDebugPanel(defaultProgress(), undefined, async () => false);
  await panel.doCopy();
  expect(panel.el.textContent).toContain('Could not copy');
});

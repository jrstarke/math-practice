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

test('rows show the number-sense ladders, with calibration while it lasts', () => {
  const rows = Object.fromEntries(debugRows(defaultProgress()));
  expect(rows['Skip-counting']).toBe('stage 1, calibrating 10 left');
  expect(rows['Place value']).toBe('stage 1, calibrating 10 left');
  const p = { ...defaultProgress(), numbers: { skip: { level: 3, window: [], calibrationLeft: 0 }, place: defaultProgress().numbers.place } };
  expect(Object.fromEntries(debugRows(p))['Skip-counting']).toBe('stage 3');
});

test('debugRows shows the coin and dollars ladders', () => {
  const rows = Object.fromEntries(debugRows(defaultProgress()));
  expect(rows['Coins']).toBe('level 2, calibrating 10 left');
  expect(rows['Dollars']).toBe('not started yet');
  const on = Object.fromEntries(debugRows({ ...defaultProgress(), dollarsOn: true, dollars: { level: 2, window: [], calibrationLeft: 0 } }));
  expect(on['Dollars']).toBe('level 2');
});

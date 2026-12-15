// @vitest-environment jsdom
import { renderFrames } from './pictureView';
import type { FrameCell } from '../core/operations/types';

const first: FrameCell[] = ['a', 'a', 'a', 'b', 'b', 'ring', 'gone', 'empty', 'empty', 'empty'];
const second: FrameCell[] = Array<FrameCell>(10).fill('empty');

test('renderFrames draws each frame as 10 cells inside .picture.frames', () => {
  const host = document.createElement('div');
  renderFrames(host, { frames: [first, second] });
  const pic = host.querySelector('.picture.frames');
  expect(pic).not.toBeNull();
  expect(host.children).toHaveLength(1);
  const frames = pic!.querySelectorAll(':scope > .frame');
  expect(frames).toHaveLength(2);
  for (const f of frames) expect(f.querySelectorAll(':scope > .cell')).toHaveLength(10);
  const kinds = [...frames[0].children].map(c => [...c.classList].find(k => k.startsWith('cell-')));
  expect(kinds).toEqual(first.map(k => `cell-${k}`));
  expect(frames[1].querySelectorAll('.cell-empty')).toHaveLength(10);
});

test('renderFrames(null) clears the container and its scale overrides', () => {
  const host = document.createElement('div');
  renderFrames(host, { frames: [first] });
  host.style.setProperty('--picture-cell', 'calc(var(--cell) * 0.5)');
  renderFrames(host, null);
  expect(host.childElementCount).toBe(0);
  expect(host.style.getPropertyValue('--picture-cell')).toBe('');
});

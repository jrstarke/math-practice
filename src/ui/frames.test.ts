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

test("the ten-frame cell styles stay inside .frame: the problem's digit boxes (.cell too) get no border from them", async () => {
  // jsdom can't compute max()/calc() borders, so read the rules: any rule that draws a border on a .cell or a cell kind is a .frame > rule.
  // Vitest serves ?raw CSS as empty, and the tsconfig has no node types: read the file through a dynamic import.
  const fsName = 'node:fs';
  const { readFileSync } = await import(/* @vite-ignore */ fsName);
  const dir = (import.meta as unknown as { dirname: string }).dirname; // this file's directory, not the cwd
  const css: string = readFileSync(`${dir}/../styles.css`, 'utf8');
  const style = document.createElement("style");
  style.textContent = css;
  document.head.append(style);
  const flat = (rules: CSSRuleList): CSSStyleRule[] => [...rules].flatMap(r =>
    r instanceof CSSStyleRule ? [r] : "cssRules" in r ? flat((r as CSSGroupingRule).cssRules) : []);
  const cellRules = flat(style.sheet!.cssRules).flatMap(r => r.selectorText.split(",").map(sel => [sel.trim(), r] as const))
    .filter(([sel]) => /\.cell(-[a-z]+)?$/.test(sel));
  expect(cellRules.some(([sel]) => sel === ".frame > .cell")).toBe(true);
  for (const [sel, r] of cellRules) {
    if (/border(?!-radius)|box-sizing/.test(r.style.cssText) || /cell-(a|b|ring|gone|empty)$/.test(sel)) expect(sel).toMatch(/^\.frame > \.cell/);
  }
  const bare = cellRules.filter(([sel]) => sel === ".cell").map(([, r]) => r.style.getPropertyValue("border-radius"));
  expect(bare).toEqual(["12px"]);
  style.remove();
});

import './world.css';
import { AREA_H, AREA_W, HORIZON_Y, type WorldItem } from '../../core/world';
import { el } from '../dom';
import { worldFrame } from './frame';
import type { FriendMode } from './friends';
import { GROUND, SKY_LOW, SKY_TOP, sceneExtent, sceneSvg, svgDataUri } from './scene';

export interface WorldStage {
  /** The full-screen root: sky/ground gradient, the fitted frame (scene picture + overlay) and the shade layer. */
  el: HTMLElement;
  frame: HTMLElement;
  /** An svg in area units over the scene, for ghosts and highlights. */
  overlay: SVGSVGElement;
  /** Empty layer above the frame, for dims. */
  shade: HTMLElement;
  /** The frame's box on screen (worldFrame). */
  box(): { left: number; top: number; width: number; height: number };
  setItems(items: WorldItem[]): void;
  /** Called after every layout, including window resizes. */
  onLayout(fn: () => void): void;
  destroy(): void;
}

const SVG_NS = 'http://www.w3.org/2000/svg';
const px = (n: number) => `${n}px`;

/** Her world full screen, fitted exactly as it is behind the math; the pick and the move-in prompt stand on it. */
export function createWorldStage(items: WorldItem[], friends: FriendMode): WorldStage {
  let current = items;
  let sceneExt: { x0: number; x1: number } | null = null;
  let box = worldFrame(window.innerWidth, window.innerHeight);
  const listeners: Array<() => void> = [];

  const scene = el('img', { class: 'pick-scene', alt: '', draggable: 'false' });
  const drawScene = () => { scene.src = svgDataUri(sceneSvg(current, { extent: sceneExt ?? { x0: 0, x1: AREA_W }, friends })); };
  const overlay = document.createElementNS(SVG_NS, 'svg');
  overlay.setAttribute('class', 'pick-overlay');
  overlay.setAttribute('viewBox', `0 0 ${AREA_W} ${AREA_H}`);
  const frame = el('div', { class: 'pick-frame', 'data-role': 'pick-frame' }, scene, overlay);
  const shade = el('div', { class: 'pick-shade' });
  const root = el('div', { class: 'world-stage' }, frame, shade);

  function layout(): void {
    // The shared frame: the world above the tray strip, standing on it, exactly as it is behind the math.
    box = worldFrame(window.innerWidth, window.innerHeight);
    Object.assign(frame.style, { left: px(box.left), top: px(box.top), width: px(box.width), height: px(box.height) });
    // The picture is wider than the frame: sky, ground and hills run to the screen's edges, the area sits in the middle.
    const s = sceneExtent(box.left, box.width, window.innerWidth);
    Object.assign(scene.style, { left: px(s.left), width: px(s.width) });
    // Drawn on the first layout whatever the extent, then again only when the extent changes.
    if (!sceneExt || s.extent.x0 !== sceneExt.x0 || s.extent.x1 !== sceneExt.x1) { sceneExt = s.extent; drawScene(); }
    const horizon = box.top + box.height * HORIZON_Y / AREA_H;
    // Flat sky above the frame, the frame's own sky gradient beside it (no seam in landscape), flat ground below.
    root.style.background = `linear-gradient(to bottom, ${SKY_TOP} 0px, ${SKY_TOP} ${px(box.top)}, `
      + `${SKY_LOW} ${px(horizon)}, ${GROUND} ${px(horizon)}, ${GROUND} 100%)`;
    for (const fn of listeners) fn();
  }

  window.addEventListener('resize', layout);
  layout();

  return {
    el: root, frame, overlay, shade,
    box: () => box,
    setItems(next) { current = next; drawScene(); },
    onLayout(fn) { listeners.push(fn); },
    destroy() { window.removeEventListener('resize', layout); },
  };
}

import './world.css';
import { AREA_H, AREA_W, HORIZON_Y, type WorldItem } from '../../core/world';
import { el } from '../dom';
import { worldFrame } from './frame';
import { GROUND, SKY_LOW, SKY_TOP, sceneExtent, sceneSvg, svgDataUri } from './scene';

const px = (n: number) => `${n}px`;

/** The sharp layer's opacity fade (`.world-sharp` in world.css: 0.5s) plus a little margin: the settle redraw waits it out. */
export const FADE_OUT_MS = 550;

/**
 * Her world behind the math: blurred once into a picture (the blur is inside the SVG, never a live CSS filter) on its
 * own layer, still, under a light veil. Behind `.app`, decorative and never in the way of a tap.
 */
export function createWorldBackground(): { el: HTMLElement; update(items: WorldItem[]): void; focus(on: boolean, wave?: boolean): void; destroy(): void } {
  const img = el('img', { class: 'world-blurred', alt: '', draggable: 'false' });
  // The sharp twin: the same world unblurred, drawn the first time she needs it. Cross-faded in by opacity (CSS), never a live blur.
  const sharp = el('img', { class: 'world-sharp', 'data-role': 'world-sharp', alt: '', draggable: 'false' });
  const veil = el('div', { class: 'world-veil', 'data-role': 'world-veil' });
  const root = el('div', { class: 'world-bg', 'data-role': 'world-bg', 'aria-hidden': 'true' }, img, sharp, veil);
  root.hidden = true;
  let key = '';
  let items: WorldItem[] = [];
  let extent = { x0: 0, x1: AREA_W };
  let rev = 0;
  let focused = false;
  let waving = false;
  let sharpKey = '';
  let settleTimer: ReturnType<typeof setTimeout> | null = null;

  function cancelSettle(): void {
    if (settleTimer !== null) { clearTimeout(settleTimer); settleTimer = null; }
  }

  function layout(): void {
    const box = worldFrame(window.innerWidth, window.innerHeight);
    // Wider than the area: the scenery runs to the screen's edges.
    const s = sceneExtent(box.left, box.width, window.innerWidth);
    const at = { left: px(s.left + box.left), top: px(box.top), width: px(s.width), height: px(box.height) };
    Object.assign(img.style, at);
    Object.assign(sharp.style, at);
    if (s.extent.x0 !== extent.x0 || s.extent.x1 !== extent.x1) { extent = s.extent; draw(); }
    const horizon = box.top + box.height * HORIZON_Y / AREA_H;
    // Flat sky above the picture, its own sky gradient beside it (no seam on wide screens), flat ground below.
    root.style.background = `linear-gradient(to bottom, ${SKY_TOP} 0px, ${SKY_TOP} ${px(box.top)}, `
      + `${SKY_LOW} ${px(horizon)}, ${GROUND} ${px(horizon)}, ${GROUND} 100%)`;
  }

  function draw(): void {
    const next = JSON.stringify([items, extent]);
    if (next === key) return;
    key = next;
    const settling = settleTimer !== null;
    cancelSettle(); // this redraw settles the sharp picture anyway
    img.src = svgDataUri(sceneSvg(items, { blur: 2, extent, friends: 'none' }));
    root.dataset.rev = String(++rev);
    drawSharp(settling);
  }

  /** Only once she has asked for focus (and then whenever the world changes), so the math never pays for it. */
  function drawSharp(settle = false): void {
    if (!focused && !settle) return;
    const friends = waving ? 'wave' : 'stand';
    const next = JSON.stringify([items, extent, friends]);
    if (next === sharpKey) return;
    sharpKey = next;
    sharp.src = svgDataUri(sceneSvg(items, { extent, friends }));
  }

  /** `wave`: the friends wave in the sharp picture (a world celebration); otherwise they only stand. */
  function focus(on: boolean, wave = false): void {
    focused = on;
    const was = waving;
    waving = on && wave;
    cancelSettle();
    root.toggleAttribute('data-focus', on);
    // Leaving a wave with the picture fading out: the hidden picture stops animating, but only once the fade-out is over (swapping it sooner would
    // snap the friends from waving to standing in plain sight).
    if (was && !on) settleTimer = setTimeout(() => { settleTimer = null; drawSharp(true); }, FADE_OUT_MS);
    else drawSharp(was && !waving);
  }

  function update(next: WorldItem[]): void {
    root.hidden = next.length === 0;
    items = next;
    draw();
  }

  window.addEventListener('resize', layout);
  layout();

  return { el: root, update, focus, destroy: () => { cancelSettle(); window.removeEventListener('resize', layout); } };
}

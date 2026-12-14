import { ROBO_WORLD_H, type FriendName } from '../../core/world';
import beepRaw from '../../../character/goggle-robot.svg?raw';
import boomRaw from '../../../character/boom.svg?raw';
import roomRaw from '../../../character/room.svg?raw';

export type FriendMode = 'none' | 'stand' | 'wave';

/** One loop of the wave, in seconds. */
const WAVE_S = 1.2;

/**
 * The robot from a character sheet, one element per line: only what is inside the outline group, without the ground
 * line, comments, Room's ROBOT-START/END markers or class names (the sheet's own animation hooks).
 */
function robotLines(raw: string): string[] {
  const start = raw.indexOf('>', raw.indexOf('<g stroke=')) + 1;
  const inner = raw.slice(start, raw.lastIndexOf('</g>'));
  const lines = inner.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('<!--'));
  const ground = lines.findIndex((l) => l.startsWith('<path') && l.includes('fill="none"') && / S\d/.test(l));
  if (ground >= 0) lines.splice(ground, 1);
  return lines.map((l) => l.replace(/ class="[^"]*"/, ''));
}

/** Multiply every stroke width by k. Boom's tube arms (a dark 18 under a white 11) keep their white centre and get a k-thick edge. */
function thicken(lines: string[], k: number): string[] {
  const r = (n: number) => +n.toFixed(2);
  return lines.map((l) => {
    if (/stroke-width="18"/.test(l)) return l.replace('stroke-width="18"', `stroke-width="${r(11 + 7 * k)}"`);
    if (/stroke="#ffffff" stroke-width="11"/.test(l)) return l;
    return l.replace(/stroke-width="([\d.]+)"/g, (_, n: string) => `stroke-width="${r(+n * k)}"`);
  });
}

/** Pull the lines matching `keys` (in that order) out of `lines`; `wrap` builds what goes where the first of them was. */
function regroup(lines: string[], keys: string[], wrap: (parts: string[]) => string): string[] {
  const at = lines.findIndex((l) => keys.some((k) => l.includes(k)));
  const taken = new Set<number>();
  const parts = keys.map((k) => {
    const i = lines.findIndex((l, j) => !taken.has(j) && l.includes(k));
    if (i < 0) throw new Error(`friend art: no line with ${k}`);
    taken.add(i);
    return lines[i];
  });
  const rest = lines.filter((_, j) => !taken.has(j));
  rest.splice(at, 0, wrap(parts));
  return rest;
}

interface Art {
  /** Outline factor over the sheet's 3.5. */
  k: number;
  /** Drawn bounds in sheet units, strokes included: x, y, width, height. */
  box: [number, number, number, number];
  /** The standing robot's elements, thickened. */
  stand: string[];
  /** The waving robot's elements, `C` standing for the per-friend class prefix and `D` for the inline delay style. */
  wave: (C: string, D: string) => string[];
  /** CSS for the wave, `C` standing for the class prefix. */
  css: (C: string) => string;
}

const OUTER = (k: number) => `stroke="#2b2b2b" stroke-width="${+(3.5 * k).toFixed(2)}" stroke-linecap="round" stroke-linejoin="round"`;

const pivot = (x: number, y: number) => `transform-box:view-box;transform-origin:${x}px ${y}px`;
const loop = (name: string, ease = 'ease-in-out') => `animation:${name} ${WAVE_S}s ${ease} infinite both`;

function beep(): Art {
  const k = 3.7;
  const lines = thicken(robotLines(beepRaw), k);
  return {
    k, box: bounds(36, 20, 364, 532, k), stand: lines,
    // Roll lean from the wheel, the right arm lifted a little at the shoulder and the claw waving from the elbow.
    wave: (C, D) => [`<g class="${C}-lean" ${D}>`, ...regroup(lines,
      ['x="253"', 'x="324"', 'M298 150', 'cx="331" cy="291" r="10"', 'cx="331" cy="291" r="3"'],
      ([upper, fore, claw, elbow, dot]) => `<g class="${C}-arm" ${D}>${upper}<g class="${C}-elbow" ${D}>${fore}${claw}</g>${elbow}${dot}</g>`), '</g>'],
    css: (C) => `.${C}-lean{${pivot(200, 532)};${loop(`${C}-lean`)}}`
      + `.${C}-arm{${pivot(255, 291)};${loop(`${C}-arm`)}}`
      + `.${C}-elbow{${pivot(331, 291)};${loop(`${C}-elbow`)}}`
      + `@keyframes ${C}-lean{0%,100%{transform:rotate(-1.5deg)}50%{transform:rotate(1.5deg)}}`
      + `@keyframes ${C}-arm{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(-12deg)}}`
      + `@keyframes ${C}-elbow{0%,100%{transform:rotate(-4deg)}50%{transform:rotate(22deg)}}`,
  };
}

function boom(): Art {
  const k = 3.2;
  const lines = thicken(robotLines(boomRaw), k);
  return {
    k, box: bounds(64, 52, 336, 494, k), stand: lines,
    // A stomp (one leg, then the other, the body dipping as each lands), the right arm swinging out and its clamp snapping.
    wave: (C, D) => {
      let l = regroup(lines, ['M236 280', 'M236 280', 'x="292" y="150"', 'x="292" y="180"', 'x="266"', 'x="273"', 'M280 133'],
        ([tube, white, top, bottom, block, rib, lines2]) => `<g class="${C}-arm" ${D}>${tube}${white}<g class="${C}-jt" ${D}>${top}</g><g class="${C}-jb" ${D}>${bottom}</g>${block}${rib}${lines2}</g>`);
      l = regroup(l, ['M140 410'], ([leg]) => `<g class="${C}-legL" ${D}>${leg}</g>`);
      l = regroup(l, ['M244 410'], ([leg]) => `<g class="${C}-legR" ${D}>${leg}</g>`);
      return [`<g class="${C}-dip" ${D}>`, ...l, '</g>'];
    },
    css: (C) => `.${C}-dip{${loop(`${C}-dip`)}}`
      + `.${C}-legL{${pivot(148, 412)};${loop(`${C}-legL`)}}`
      + `.${C}-legR{${pivot(252, 412)};${loop(`${C}-legR`)}}`
      + `.${C}-arm{${pivot(236, 280)};${loop(`${C}-arm`)}}`
      + `.${C}-jt{${pivot(296, 158)};${loop(`${C}-jt`, 'linear')}}`
      + `.${C}-jb{${pivot(296, 188)};${loop(`${C}-jb`, 'linear')}}`
      + `@keyframes ${C}-dip{0%,20%,50%,70%,100%{transform:translateY(0)}28%,78%{transform:translateY(-8px)}40%,90%{transform:translateY(3px)}}`
      + `@keyframes ${C}-legL{0%,20%,50%,100%{transform:rotate(0)}30%{transform:rotate(10deg)}}`
      + `@keyframes ${C}-legR{0%,50%,70%,100%{transform:rotate(0)}80%{transform:rotate(-10deg)}}`
      + `@keyframes ${C}-arm{0%,100%{transform:rotate(0)}50%{transform:rotate(14deg)}}`
      + `@keyframes ${C}-jt{0%,10%,40%,60%,90%,100%{transform:rotate(0)}20%,32%,70%,82%{transform:rotate(-28deg)}}`
      + `@keyframes ${C}-jb{0%,10%,40%,60%,90%,100%{transform:rotate(0)}20%,32%,70%,82%{transform:rotate(28deg)}}`,
  };
}

function room(): Art {
  const k = 2.8;
  const lines = thicken(robotLines(roomRaw.replace(/<!--ROBOT-(START|END)-->/g, '')), k);
  return {
    k, box: bounds(60, 118, 340, 500, k), stand: lines,
    // The glide-bob, and the right lower arm waving its hand beside the head.
    wave: (C, D) => [`<g class="${C}-bob" ${D}>`, ...regroup(lines, ['M228 404', 'cx="308" cy="332"'],
      ([arm, hand]) => `<g class="${C}-arm" ${D}>${arm}${hand}</g>`), '</g>'],
    css: (C) => `.${C}-bob{${loop(`${C}-bob`)}}`
      + `.${C}-arm{${pivot(228, 404)};${loop(`${C}-arm`)}}`
      + `@keyframes ${C}-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}`
      + `@keyframes ${C}-arm{0%,100%{transform:rotate(-8deg)}50%{transform:rotate(12deg)}}`,
  };
}

/** The drawn box from the outline's extremes, grown by half the thickest outline there (3.5k). */
function bounds(x0: number, y0: number, x1: number, y1: number, k: number): [number, number, number, number] {
  const h = 1.75 * k;
  return [x0 - h, y0 - h, x1 - x0 + 2 * h, y1 - y0 + 2 * h].map((n) => +n.toFixed(2)) as [number, number, number, number];
}

let arts: Record<FriendName, Art> | null = null;
const art = (name: FriendName): Art => (arts ??= { beep: beep(), boom: boom(), room: room() })[name];

const n2 = (n: number) => +n.toFixed(3);

/**
 * One friend in world units: feet at (x, feetY), ROBO_WORLD_H * scale tall, centred on x. 'stand' is still; 'wave'
 * loops a wave (its keyframes in the group's own <style>), starting `delayS` seconds late.
 */
export function friendSvg(name: FriendName, x: number, feetY: number, scale: number, pose: 'stand' | 'wave', delayS: number): string {
  const a = art(name);
  const [bx, by, bw, bh] = a.box;
  const h = ROBO_WORLD_H * scale, w = h * bw / bh;
  const C = `fr-${name}`;
  const body = pose === 'wave' ? a.wave(C, `style="animation-delay:${n2(delayS)}s"`).join('') : a.stand.join('');
  const style = pose === 'wave' ? `<style>${a.css(C)}</style>` : '';
  return `<g data-friend="${name}">${style}<svg x="${n2(x - w / 2)}" y="${n2(feetY - h)}" width="${n2(w)}" height="${n2(h)}" viewBox="${bx} ${by} ${bw} ${bh}" overflow="visible">`
    + `<g ${OUTER(a.k)}>${body}</g></svg></g>`;
}

/** The standing friend on its own, for buttons. */
export function friendIcon(name: FriendName): string {
  const a = art(name);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${a.box.join(' ')}" focusable="false" aria-hidden="true"><g ${OUTER(a.k)}>${a.stand.join('')}</g></svg>`;
}

export const prefersReducedMotion = (): boolean =>
  typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

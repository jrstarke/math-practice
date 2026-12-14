import './world.css';
import {
  AREA_H, AREA_W, FRIEND_NAMES, MOVE_IN_PROMPT, initialWorld, moveIn, welcomeHome, type FriendName, type WorldItem,
} from '../../core/world';
import { el } from '../dom';
import { createFigure, setFigure } from '../robo/drawing';
import { friendIcon } from './friends';
import { PICK_CHEER_MS } from './pick';
import { itemScale } from './scene';
import { createWorldStage } from './stage';

export interface MoveInDeps {
  items: WorldItem[];
  /** Index into items: the vacant house a friend moves into. */
  house: number;
  /** Who can move in (the homeless friends), one button each, in this order. */
  friends: FriendName[];
  /** Called once, on OK. */
  onMovedIn(friend: FriendName): void;
  /** Called PICK_CHEER_MS after OK. */
  onDone(): void;
}

/** A house's drawing (kinds.ts) at scale 1 spans x -30..30 and y -64..0 around its feet; the lit box adds LIT_PAD world
 * units on every side (the roof's stroke and round joins poke past the drawn extent). */
const HOUSE_DRAWN_HALF_W = 30, HOUSE_TOP = 64, LIT_PAD = 2;

const px = (n: number) => `${n}px`;

/** The move-in prompt: her world full screen with one house lit, a button per homeless friend, OK. */
export function createMoveIn(deps: MoveInDeps): { el: HTMLElement; destroy(): void } {
  const stage = createWorldStage(deps.items, 'stand');
  const { shade } = stage;
  const house = deps.items[deps.house];

  const figure = createFigure();
  setFigure(figure, { light: 'off', mouth: 'flat', look: 'front', arms: 'down' });
  const words = el('div', { class: 'robo-words pick-words', 'data-role': 'movein-words' }, MOVE_IN_PROMPT);
  const robo = el('div', { class: 'pick-robo' }, el('div', { class: 'pick-figure' }, figure), words);

  const friendButtons = deps.friends.map((name) => {
    const icon = el('span', { class: 'movein-icon', 'aria-hidden': 'true' });
    icon.innerHTML = friendIcon(name);
    return el('button', { type: 'button', class: 'pick-kind movein-friend', 'data-role': 'movein-friend', 'data-friend': name },
      icon, el('span', {}, FRIEND_NAMES[name]));
  });
  const okButton = el('button', { type: 'button', class: 'pick-ok', 'data-role': 'movein-ok', disabled: true }, 'OK');
  const tray = el('div', { class: 'pick-tray' }, el('div', { class: 'pick-kinds' }, ...friendButtons), okButton);
  const bottom = el('div', { class: 'pick-bottom' }, robo, tray);

  const root = el('div', { class: 'pick movein', 'data-role': 'movein', role: 'dialog', 'aria-label': 'Move a friend in' },
    stage.el, bottom);

  let friend: FriendName | null = null;
  let locked = false;
  let timer: ReturnType<typeof setTimeout> | null = null;

  /** Dims everything outside the house's drawn extent (beyond the frame too) and outlines it. */
  function drawShade(): void {
    shade.innerHTML = '';
    if (locked || !house) return;
    const s = itemScale(house);
    const box = stage.box();
    const sx = box.width / AREA_W, sy = box.height / AREA_H;
    const l = box.left + (house.x - HOUSE_DRAWN_HALF_W * s - LIT_PAD) * sx, r = box.left + (house.x + HOUSE_DRAWN_HALF_W * s + LIT_PAD) * sx;
    const t = box.top + (house.y - HOUSE_TOP * s - LIT_PAD) * sy, b = box.top + (house.y + LIT_PAD) * sy;
    const vw = window.innerWidth, vh = window.innerHeight;
    const rect = (role: string, x: number, y: number, w: number, h: number) => {
      const d = el('div', { class: role, 'data-role': role });
      Object.assign(d.style, { left: px(x), top: px(y), width: px(Math.max(0, w)), height: px(Math.max(0, h)) });
      return d;
    };
    shade.append(
      rect('pick-dim', 0, 0, vw, t),
      rect('pick-dim', 0, b, vw, vh - b),
      rect('pick-dim', 0, t, l, b - t),
      rect('pick-dim', r, t, vw - r, b - t),
      rect('pick-zone', l, t, r - l, b - t),
    );
  }

  function choose(next: FriendName): void {
    friend = next;
    for (const b of friendButtons) b.toggleAttribute('data-selected', b.dataset.friend === next);
    okButton.disabled = false;
  }

  function ok(): void {
    if (!friend) return;
    locked = true;
    deps.onMovedIn(friend);
    root.dataset.locked = '';
    for (const b of friendButtons) b.disabled = true;
    okButton.disabled = true;
    shade.innerHTML = '';
    stage.setItems(moveIn({ ...initialWorld(), items: deps.items }, deps.house, friend).items);
    setFigure(figure, { light: 'green', mouth: 'smile', arms: 'up' });
    words.textContent = welcomeHome(friend);
    timer = setTimeout(() => { timer = null; deps.onDone(); }, PICK_CHEER_MS);
  }

  function onPointerDown(e: Event): void {
    if (locked) return;
    const target = e.target as Element | null;
    if (!target?.closest) return;
    const f = target.closest<HTMLElement>('[data-role="movein-friend"]');
    if (f) { choose(f.dataset.friend as FriendName); return; }
    if (target.closest('[data-role="movein-ok"]')) ok();
  }

  root.addEventListener('pointerdown', onPointerDown);
  stage.onLayout(drawShade);
  drawShade();

  return {
    el: root,
    destroy() {
      root.removeEventListener('pointerdown', onPointerDown);
      stage.destroy();
      if (timer) clearTimeout(timer);
      timer = null;
    },
  };
}

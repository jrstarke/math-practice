import { initialOpState, type OpState } from './adaptive';
import { initialDayStreak, type DayStreak } from './days';
import type { Op, SenseKind } from './types';
import { initialWorld, type WorldState } from './world';

export type OpKey = 'addition' | 'subtraction' | 'multiplication' | 'division';

/** The operations a blank shape (a missing-number problem) can be about. */
export type ShapeKey = 'addition' | 'subtraction';

export interface Progress {
  version: 14;
  unlocked: OpKey[]; // operations in the mix; once unlocked, always unlocked
  addition: OpState;
  subtraction: OpState;
  multiplication: OpState;
  division: OpState;
  streak: number;
  bestStreak: number;
  total: number; // clean answers ever; never resets
  muted: boolean;
  installTipShown: boolean;
  /** After an unlock, the next `left` problems are the new operation (saved so a reload doesn't lose it). */
  welcome: { op: OpKey; left: number } | null;
  /** Her days-in-a-row streak (shown only in Robo's words) and her days practised in total (not shown yet). */
  day: DayStreak;
  /** When the app was last hidden (epoch ms), so a reload soon after a short switch isn't a fresh start. */
  hiddenAt: number | null;
  /** Robo's world: what she has placed, the picks used and the pick on offer. */
  world: WorldState;
  /** The blank-shape ladder per operation (three stages). */
  shapes: Record<ShapeKey, OpState>;
  /** The block-problem ladder per operation (three stages). */
  blocks: Record<ShapeKey, OpState>;
  /** The number-sense ladder per kind (skip-counting, place value; three stages). */
  numbers: Record<SenseKind, OpState>;
  /** The coin ladder (three levels). A new profile starts at level 2: she already knows the coins. */
  money: OpState;
  /** The dollars ladder (Grade 3: loonie, toonie, bills; three levels). */
  dollars: OpState;
  /** True once the coin ladder first reached level 3: dollars problems are drawn beside coins from then on, and stay on. */
  dollarsOn: boolean;
}

export function defaultProgress(): Progress {
  return {
    version: 14,
    unlocked: ['addition'],
    addition: initialOpState(),
    subtraction: initialOpState(),
    multiplication: initialOpState(),
    division: initialOpState(),
    streak: 0,
    bestStreak: 0,
    total: 0,
    muted: false,
    installTipShown: false,
    welcome: null,
    day: initialDayStreak(),
    hiddenAt: null,
    world: initialWorld(),
    shapes: { addition: initialOpState(), subtraction: initialOpState() },
    blocks: { addition: initialOpState(), subtraction: initialOpState() },
    numbers: { skip: initialOpState(), place: initialOpState() },
    money: { ...initialOpState(), level: 2 },
    dollars: initialOpState(),
    dollarsOn: false,
  };
}

const OP_KEY_BY_OP: Record<Op, OpKey> = { '+': 'addition', '-': 'subtraction', '×': 'multiplication', '÷': 'division' };
const OP_BY_OP_KEY: Record<OpKey, Op> = { addition: '+', subtraction: '-', multiplication: '×', division: '÷' };

export function opKey(op: Op): OpKey {
  return OP_KEY_BY_OP[op];
}

export function opOf(key: OpKey): Op {
  return OP_BY_OP_KEY[key];
}

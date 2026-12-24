import { BLOCK_MAX_STAGE, DOLLARS_MAX_STAGE, initialOpState, MONEY_MAX_STAGE, SENSE_MAX_STAGE, SHAPE_MAX_STAGE } from './core/adaptive';
import { initialDayStreak, type DayStreak } from './core/days';
import { isValidWorld, initialWorld, repairWorld } from './core/world';
import { defaultProgress, type OpKey, type Progress } from './core/progress';

/**
 * Each version lives under its own key, so an older build never reads a newer record and resets her progress.
 * Older keys are read once to migrate and never written, so a rollback still finds the last save it understands.
 */
export const STORAGE_KEY = 'math-practice-progress-v14';
export const V13_STORAGE_KEY = 'math-practice-progress-v13';
export const V12_STORAGE_KEY = 'math-practice-progress-v12';
export const V11_STORAGE_KEY = 'math-practice-progress-v11';
export const V10_STORAGE_KEY = 'math-practice-progress-v10';
export const V9_STORAGE_KEY = 'math-practice-progress-v9';
export const V8_STORAGE_KEY = 'math-practice-progress-v8';
export const V7_STORAGE_KEY = 'math-practice-progress-v7';
export const V6_STORAGE_KEY = 'math-practice-progress-v6';
export const V5_STORAGE_KEY = 'math-practice-progress-v5';
export const V4_STORAGE_KEY = 'math-practice-progress-v4';
export const V3_STORAGE_KEY = 'math-practice-progress-v3';
export const V2_STORAGE_KEY = 'math-practice-progress-v2';
export const LEGACY_STORAGE_KEY = 'math-practice-progress';

export interface ProgressStore {
  load(): Progress;
  save(p: Progress): void;
}

type KV = Pick<Storage, 'getItem' | 'setItem'>;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isIntIn = (x: unknown, lo: number, hi: number) => Number.isInteger(x) && (x as number) >= lo && (x as number) <= hi;

function isValidOpState(x: unknown, maxLevel = 9): boolean {
  return isObj(x)
    && isIntIn(x.level, 1, maxLevel)
    && Array.isArray(x.window)
    && x.window.length <= 5
    && x.window.every(v => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1)
    && isIntIn(x.calibrationLeft, 0, 10);
}

/** Fields shared by every saved version. */
function hasValidCommonFields(x: Record<string, unknown>): boolean {
  return isValidOpState(x.addition)
    && isValidOpState(x.subtraction)
    && isIntIn(x.streak, 0, Number.MAX_SAFE_INTEGER)
    && isIntIn(x.bestStreak, 0, Number.MAX_SAFE_INTEGER)
    && typeof x.muted === 'boolean'
    && typeof x.installTipShown === 'boolean';
}

/** v14 added the dollars ladder and its unlock flag. */
type ProgressV13 = Omit<Progress, 'version' | 'dollars' | 'dollarsOn'> & { version: 13 };
/** v13 added the coin ladder. */
type ProgressV12 = Omit<ProgressV13, 'version' | 'money'> & { version: 12 };
/** v12 added the number-sense ladders. */
type ProgressV11 = Omit<ProgressV12, 'version' | 'numbers'> & { version: 11 };
/** v11 added the block-problem ladders. */
type ProgressV10 = Omit<ProgressV11, 'version' | 'blocks'> & { version: 10 };
/** v10 added the blank-shape ladders. */
type ProgressV9 = Omit<ProgressV10, 'version' | 'shapes'> & { version: 9 };
/** v9 added Robo's world. */
type ProgressV8 = Omit<ProgressV9, 'version' | 'world'> & { version: 8 };
/** v8 added days practised in total to the day streak. */
type ProgressV7 = Omit<ProgressV8, 'version' | 'day'> & { version: 7; day: Omit<DayStreak, 'practised'> };
/** v7 added the day streak and when the app was last hidden. */
type ProgressV6 = Omit<ProgressV7, 'version' | 'day' | 'hiddenAt'> & { version: 6 };
/** v6 added division and the unlock welcome. */
type ProgressV5 = Omit<ProgressV6, 'version' | 'division' | 'welcome'> & { version: 5 };
/** Same shape as v5; only the meaning of multiplication levels 7-9 differs. */
type ProgressV4 = Omit<ProgressV5, 'version'> & { version: 4 };
type ProgressV3 = Omit<ProgressV4, 'version' | 'multiplication'> & { version: 3 };
type ProgressV2 = Omit<ProgressV3, 'version' | 'unlocked'> & { version: 2 };
type ProgressV1 = Omit<ProgressV2, 'version' | 'total'> & { version: 1 };
const OP_KEYS: readonly OpKey[] = ['addition', 'subtraction'];
const OP_KEYS_V4: readonly OpKey[] = ['addition', 'subtraction', 'multiplication'];
const OP_KEYS_V6: readonly OpKey[] = ['addition', 'subtraction', 'multiplication', 'division'];

function isValidProgressV1(x: unknown): x is ProgressV1 {
  return isObj(x) && x.version === 1 && hasValidCommonFields(x);
}

function isValidProgressV2(x: unknown): x is ProgressV2 {
  return isObj(x) && x.version === 2 && hasValidCommonFields(x) && isIntIn(x.total, 0, Number.MAX_SAFE_INTEGER);
}

/** Accepts only the operations v3 ever knew about; untouched by the v4 upgrade. */
function isValidUnlocked(x: unknown): boolean {
  return Array.isArray(x)
    && x.includes('addition')
    && x.every(k => (OP_KEYS as readonly unknown[]).includes(k))
    && new Set(x).size === x.length;
}

/** Today's v3 checks, kept verbatim under a new name now that v4 is current. */
function isValidProgressV3(x: unknown): x is ProgressV3 {
  return isObj(x) && x.version === 3 && hasValidCommonFields(x)
    && isIntIn(x.total, 0, Number.MAX_SAFE_INTEGER) && isValidUnlocked(x.unlocked);
}

/** Like isValidUnlocked, but also accepts multiplication now that it can be unlocked. */
function isValidUnlockedV4(x: unknown): boolean {
  return Array.isArray(x)
    && x.includes('addition')
    && x.every(k => (OP_KEYS_V4 as readonly unknown[]).includes(k))
    && new Set(x).size === x.length;
}

/** Fields shared by v4 and v5, which differ only in their version number. */
function hasValidV4Fields(x: Record<string, unknown>): boolean {
  return hasValidCommonFields(x) && isValidOpState(x.multiplication)
    && isIntIn(x.total, 0, Number.MAX_SAFE_INTEGER) && isValidUnlockedV4(x.unlocked);
}

function isValidProgressV4(x: unknown): x is ProgressV4 {
  return isObj(x) && x.version === 4 && hasValidV4Fields(x);
}

function isValidProgressV5(x: unknown): x is ProgressV5 {
  return isObj(x) && x.version === 5 && hasValidV4Fields(x);
}

/** Like isValidUnlockedV4, but also accepts division. */
function isValidUnlockedV6(x: unknown): x is OpKey[] {
  return Array.isArray(x)
    && x.includes('addition')
    && x.every(k => (OP_KEYS_V6 as readonly unknown[]).includes(k))
    && new Set(x).size === x.length;
}

/** null, or a countdown of 0-3 for an operation that is unlocked. */
function isValidWelcome(x: unknown, unlocked: OpKey[]): boolean {
  return x === null || (isObj(x) && unlocked.includes(x.op as OpKey) && isIntIn(x.left, 0, 3));
}

function isValidProgressV6(x: unknown): x is ProgressV6 {
  return isObj(x) && x.version === 6 && hasValidV6Fields(x);
}

const isDate = (x: unknown) => x === null || (typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x));

/** The day streak as v7 saved it (no days practised). */
function isValidDayStreakV7(x: unknown): boolean {
  return isObj(x) && isDate(x.date) && isDate(x.lastDone)
    && isIntIn(x.right, 0, Number.MAX_SAFE_INTEGER) && isIntIn(x.days, 0, Number.MAX_SAFE_INTEGER);
}

function isValidDayStreak(x: unknown): boolean {
  return isValidDayStreakV7(x) && isObj(x) && isIntIn(x.practised, 0, Number.MAX_SAFE_INTEGER);
}

const isValidHiddenAt = (x: unknown) => x === null || (typeof x === 'number' && Number.isFinite(x));

function isValidProgressV7(x: unknown): x is ProgressV7 {
  return isObj(x) && x.version === 7 && hasValidV6Fields(x) && isValidDayStreakV7(x.day) && isValidHiddenAt(x.hiddenAt);
}

function isValidProgressV8(x: unknown): x is ProgressV8 {
  return isObj(x) && x.version === 8 && hasValidV6Fields(x) && isValidDayStreak(x.day) && isValidHiddenAt(x.hiddenAt);
}

function isValidProgressV9(x: unknown): x is ProgressV9 {
  return isObj(x) && x.version === 9 && hasValidV6Fields(x) && isValidDayStreak(x.day) && isValidHiddenAt(x.hiddenAt)
    && isValidWorld(x.world);
}

function isValidShapes(x: unknown): boolean {
  return isObj(x) && isValidOpState(x.addition, SHAPE_MAX_STAGE) && isValidOpState(x.subtraction, SHAPE_MAX_STAGE);
}

function isValidProgressV10(x: unknown): x is ProgressV10 {
  return isObj(x) && x.version === 10 && hasValidV6Fields(x) && isValidDayStreak(x.day) && isValidHiddenAt(x.hiddenAt)
    && isValidWorld(x.world) && isValidShapes(x.shapes);
}

function isValidBlocks(x: unknown): boolean {
  return isObj(x) && isValidOpState(x.addition, BLOCK_MAX_STAGE) && isValidOpState(x.subtraction, BLOCK_MAX_STAGE);
}

function isValidProgressV11(x: unknown): x is ProgressV11 {
  return isObj(x) && x.version === 11 && hasValidV6Fields(x) && isValidDayStreak(x.day) && isValidHiddenAt(x.hiddenAt)
    && isValidWorld(x.world) && isValidShapes(x.shapes) && isValidBlocks(x.blocks);
}

function isValidNumbers(x: unknown): boolean {
  return isObj(x) && isValidOpState(x.skip, SENSE_MAX_STAGE) && isValidOpState(x.place, SENSE_MAX_STAGE);
}

function isValidProgressV12(x: unknown): x is ProgressV12 {
  return isObj(x) && x.version === 12 && hasValidV6Fields(x) && isValidDayStreak(x.day) && isValidHiddenAt(x.hiddenAt)
    && isValidWorld(x.world) && isValidShapes(x.shapes) && isValidBlocks(x.blocks) && isValidNumbers(x.numbers);
}

function isValidProgressV13(x: unknown): x is ProgressV13 {
  return isObj(x) && x.version === 13 && hasValidV6Fields(x) && isValidDayStreak(x.day) && isValidHiddenAt(x.hiddenAt)
    && isValidWorld(x.world) && isValidShapes(x.shapes) && isValidBlocks(x.blocks) && isValidNumbers(x.numbers) && isValidOpState(x.money, MONEY_MAX_STAGE);
}

export function isValidProgress(x: unknown): x is Progress {
  return isObj(x) && x.version === 14 && hasValidV6Fields(x) && isValidDayStreak(x.day) && isValidHiddenAt(x.hiddenAt)
    && isValidWorld(x.world) && isValidShapes(x.shapes) && isValidBlocks(x.blocks) && isValidNumbers(x.numbers) && isValidOpState(x.money, MONEY_MAX_STAGE)
    && isValidOpState(x.dollars, DOLLARS_MAX_STAGE) && typeof x.dollarsOn === 'boolean';
}

/** Fields v6 to v12 share. */
function hasValidV6Fields(x: Record<string, unknown>): boolean {
  return hasValidCommonFields(x)
    && isValidOpState(x.multiplication) && isValidOpState(x.division)
    && isIntIn(x.total, 0, Number.MAX_SAFE_INTEGER)
    && isValidUnlockedV6(x.unlocked) && isValidWelcome(x.welcome, x.unlocked);
}

/** v1 had no running total: start it at the best streak, as credit for work already done. */
function upgradeV1(p: ProgressV1): ProgressV2 {
  return { ...p, version: 2, total: p.bestStreak };
}

/** v2 players already practised both operations, so both stay unlocked (never re-locked by an upgrade). */
function upgradeV2(p: ProgressV2): ProgressV3 {
  return { ...p, version: 3, unlocked: ['addition', 'subtraction'] };
}

/** v3 players' unlocks carry over as-is; if she already qualifies for multiplication, the path rule
 * announces it naturally on her next at-level answer rather than during this upgrade. */
function upgradeV3(p: ProgressV3): ProgressV4 {
  return { ...p, version: 4, multiplication: initialOpState() };
}

/**
 * v5 reordered multiplication's top levels (v4: 7 = facts 6-9, 8 = 2-digit × 2-9, 9 = 3-digit × 2-5;
 * v5: 7 = 2-digit × 2-5, 8 = 3-digit × 2-5, 9 = facts 6-9). Each old level goes to the new level closest to
 * what she was practising; a moved level's window is cleared, since its scores were for other problems.
 */
const V4_MULTIPLICATION_LEVEL: Record<number, number> = { 7: 7, 8: 7, 9: 8 };

function upgradeV4(p: ProgressV4): ProgressV5 {
  const { level } = p.multiplication;
  const moved = level in V4_MULTIPLICATION_LEVEL;
  const multiplication = moved ? { ...p.multiplication, level: V4_MULTIPLICATION_LEVEL[level], window: [] } : p.multiplication;
  return { ...p, version: 5, multiplication };
}

/** v5 players start division unstarted; the path rule unlocks it on her next at-level answer if she qualifies. */
function upgradeV5(p: ProgressV5): ProgressV6 {
  return { ...p, version: 6, division: initialOpState(), welcome: null };
}

/** v6 players start with no days yet: the first day she completes is day 1. */
function upgradeV6(p: ProgressV6): ProgressV7 {
  const { practised: _, ...day } = initialDayStreak();
  return { ...p, version: 7, day, hiddenAt: null };
}

/** v7 players' days in a row are a floor on the days they've practised (the streak is that new), so they count. */
function upgradeV7(p: ProgressV7): ProgressV8 {
  return { ...p, version: 8, day: { ...p.day, practised: p.day.days } };
}

/** v8 players start with an empty world; her first pick arrives once she has practised enough days. */
function upgradeV8(p: ProgressV8): ProgressV9 {
  return { ...p, version: 9, world: initialWorld() };
}

/** v9 players start both blank-shape ladders at stage 1, calibrating. */
function upgradeV9(p: ProgressV9): ProgressV10 {
  return { ...p, version: 10, shapes: { addition: initialOpState(), subtraction: initialOpState() } };
}

/** v10 players start both block-problem ladders at stage 1, calibrating. */
function upgradeV10(p: ProgressV10): ProgressV11 {
  return { ...p, version: 11, blocks: { addition: initialOpState(), subtraction: initialOpState() } };
}

/** v11 players start both number-sense ladders at stage 1, calibrating. */
function upgradeV11(p: ProgressV11): ProgressV12 {
  return { ...p, version: 12, numbers: { skip: initialOpState(), place: initialOpState() } };
}

/** v12 players start the coin ladder at level 2 (she knows the coins), calibrating. */
function upgradeV12(p: ProgressV12): ProgressV13 {
  return { ...p, version: 13, money: { ...initialOpState(), level: 2 } };
}

/** v13 players start the dollars ladder at level 1, calibrating; it is on only if the coin ladder already reached level 3. */
function upgradeV13(p: ProgressV13): Progress {
  return { ...p, version: 14, dollars: initialOpState(), dollarsOn: p.money.level >= 3 };
}

function readJson(storage: KV, key: string): unknown {
  const raw = storage.getItem(key);
  if (raw === null) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

/** Progress persistence that never throws; falls back to memory when storage is unavailable. */
export function createStore(storage: KV | null): ProgressStore {
  let memory: Progress | null = null;
  return {
    load() {
      if (!storage) return memory ?? defaultProgress();
      try {
        const raw = readJson(storage, STORAGE_KEY);
        const current = isObj(raw) && 'world' in raw ? { ...raw, world: repairWorld(raw.world) } : raw;
        if (isValidProgress(current)) return current;
        const rawV13 = readJson(storage, V13_STORAGE_KEY);
        const v13 = isObj(rawV13) && 'world' in rawV13 ? { ...rawV13, world: repairWorld(rawV13.world) } : rawV13;
        if (isValidProgressV13(v13)) return upgradeV13(v13);
        const rawV12 = readJson(storage, V12_STORAGE_KEY);
        const v12 = isObj(rawV12) && 'world' in rawV12 ? { ...rawV12, world: repairWorld(rawV12.world) } : rawV12;
        if (isValidProgressV12(v12)) return upgradeV13(upgradeV12(v12));
        const rawV11 = readJson(storage, V11_STORAGE_KEY);
        const v11 = isObj(rawV11) && 'world' in rawV11 ? { ...rawV11, world: repairWorld(rawV11.world) } : rawV11;
        if (isValidProgressV11(v11)) return upgradeV13(upgradeV12(upgradeV11(v11)));
        const rawV10 = readJson(storage, V10_STORAGE_KEY);
        const v10 = isObj(rawV10) && 'world' in rawV10 ? { ...rawV10, world: repairWorld(rawV10.world) } : rawV10;
        if (isValidProgressV10(v10)) return upgradeV13(upgradeV12(upgradeV11(upgradeV10(v10))));
        const rawV9 = readJson(storage, V9_STORAGE_KEY);
        const v9 = isObj(rawV9) && 'world' in rawV9 ? { ...rawV9, world: repairWorld(rawV9.world) } : rawV9;
        if (isValidProgressV9(v9)) return upgradeV13(upgradeV12(upgradeV11(upgradeV10(upgradeV9(v9)))));
        const v8 = readJson(storage, V8_STORAGE_KEY);
        if (isValidProgressV8(v8)) return upgradeV13(upgradeV12(upgradeV11(upgradeV10(upgradeV9(upgradeV8(v8))))));
        const v7 = readJson(storage, V7_STORAGE_KEY);
        if (isValidProgressV7(v7)) return upgradeV13(upgradeV12(upgradeV11(upgradeV10(upgradeV9(upgradeV8(upgradeV7(v7)))))));
        const v6 = readJson(storage, V6_STORAGE_KEY);
        if (isValidProgressV6(v6)) return upgradeV13(upgradeV12(upgradeV11(upgradeV10(upgradeV9(upgradeV8(upgradeV7(upgradeV6(v6))))))));
        const v5 = readJson(storage, V5_STORAGE_KEY);
        if (isValidProgressV5(v5)) return upgradeV13(upgradeV12(upgradeV11(upgradeV10(upgradeV9(upgradeV8(upgradeV7(upgradeV6(upgradeV5(v5)))))))));
        const v4 = readJson(storage, V4_STORAGE_KEY);
        if (isValidProgressV4(v4)) return upgradeV13(upgradeV12(upgradeV11(upgradeV10(upgradeV9(upgradeV8(upgradeV7(upgradeV6(upgradeV5(upgradeV4(v4))))))))));
        const v3 = readJson(storage, V3_STORAGE_KEY);
        if (isValidProgressV3(v3)) return upgradeV13(upgradeV12(upgradeV11(upgradeV10(upgradeV9(upgradeV8(upgradeV7(upgradeV6(upgradeV5(upgradeV4(upgradeV3(v3)))))))))));
        const v2 = readJson(storage, V2_STORAGE_KEY);
        if (isValidProgressV2(v2)) return upgradeV13(upgradeV12(upgradeV11(upgradeV10(upgradeV9(upgradeV8(upgradeV7(upgradeV6(upgradeV5(upgradeV4(upgradeV3(upgradeV2(v2))))))))))));
        const v1 = readJson(storage, LEGACY_STORAGE_KEY);
        return isValidProgressV1(v1) ? upgradeV13(upgradeV12(upgradeV11(upgradeV10(upgradeV9(upgradeV8(upgradeV7(upgradeV6(upgradeV5(upgradeV4(upgradeV3(upgradeV2(upgradeV1(v1))))))))))))) : defaultProgress();
      } catch {
        return defaultProgress();
      }
    },
    save(p) {
      if (!storage) { memory = p; return; }
      try {
        storage.setItem(STORAGE_KEY, JSON.stringify(p));
      } catch {
        // Storage full or blocked: progress for this session is lost, but the app keeps working.
      }
    },
  };
}

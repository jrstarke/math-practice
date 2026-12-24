import { initialDayStreak } from './core/days';
import { defaultProgress, type OpKey } from './core/progress';
import { initialWorld } from './core/world';
import { createStore, LEGACY_STORAGE_KEY, STORAGE_KEY, V2_STORAGE_KEY, V3_STORAGE_KEY, V4_STORAGE_KEY, V5_STORAGE_KEY, V6_STORAGE_KEY, V7_STORAGE_KEY, V8_STORAGE_KEY, V9_STORAGE_KEY, V10_STORAGE_KEY, V11_STORAGE_KEY, V12_STORAGE_KEY, V13_STORAGE_KEY } from './storage';

const mem = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

const v1 = {
  version: 1,
  addition: { level: 6, window: [1, 0.8, 1], calibrationLeft: 0 },
  subtraction: { level: 5, window: [0.3], calibrationLeft: 0 },
  streak: 58, bestStreak: 61, muted: false, installTipShown: true,
};
const v2 = { ...v1, version: 2, total: 75 };
const both = ['addition', 'subtraction'];
const initialMultiplication = { level: 1, window: [], calibrationLeft: 10 };
const v6Extras = { division: { level: 1, window: [], calibrationLeft: 10 }, welcome: null };
const v7Extras = { day: initialDayStreak(), hiddenAt: null };
const v9Extras = { world: initialWorld() };
const initialShapes = { addition: { level: 1, window: [], calibrationLeft: 10 }, subtraction: { level: 1, window: [], calibrationLeft: 10 } };
const v10Extras = { shapes: initialShapes };
const v11Extras = { blocks: initialShapes };
const freshNumbers = { skip: { level: 1, window: [], calibrationLeft: 10 }, place: { level: 1, window: [], calibrationLeft: 10 } };
const freshMoney = { level: 2, window: [], calibrationLeft: 10 };
const v12Extras = { numbers: freshNumbers };
const v13Extras = { money: freshMoney };
const v14Extras = { dollars: { level: 1, window: [], calibrationLeft: 10 }, dollarsOn: false };

test('defaults are v13 with multiplication and division unstarted, no welcome and no days yet', () => {
  expect(defaultProgress()).toMatchObject({ version: 14, unlocked: ['addition'], welcome: null });
  expect(defaultProgress()).toMatchObject({ day: initialDayStreak(), hiddenAt: null });
  expect(defaultProgress().division).toEqual({ level: 1, window: [], calibrationLeft: 10 });
  expect(defaultProgress().multiplication).toEqual({ level: 1, window: [], calibrationLeft: 10 });
});

test('each version is stored under its own key so older builds never read it', () => {
  expect(STORAGE_KEY).toBe('math-practice-progress-v14');
  expect(V13_STORAGE_KEY).toBe('math-practice-progress-v13');
  expect(V12_STORAGE_KEY).toBe('math-practice-progress-v12');
  expect(V11_STORAGE_KEY).toBe('math-practice-progress-v11');
  expect(V10_STORAGE_KEY).toBe('math-practice-progress-v10');
  expect(V9_STORAGE_KEY).toBe('math-practice-progress-v9');
  expect(V8_STORAGE_KEY).toBe('math-practice-progress-v8');
  expect(V7_STORAGE_KEY).toBe('math-practice-progress-v7');
  expect(V6_STORAGE_KEY).toBe('math-practice-progress-v6');
  expect(V5_STORAGE_KEY).toBe('math-practice-progress-v5');
  expect(V4_STORAGE_KEY).toBe('math-practice-progress-v4');
  expect(V3_STORAGE_KEY).toBe('math-practice-progress-v3');
  expect(V2_STORAGE_KEY).toBe('math-practice-progress-v2');
  expect(LEGACY_STORAGE_KEY).toBe('math-practice-progress');
});

test('migrates a realistic v1 record', () => {
  const s = mem();
  s.m.set(LEGACY_STORAGE_KEY, JSON.stringify(v1));
  expect(createStore(s).load()).toEqual({ ...v1, version: 14, total: 61, unlocked: both, multiplication: initialMultiplication, ...v6Extras, ...v7Extras, ...v9Extras, ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

test('migrates a v2 record, keeping everything and unlocking both', () => {
  const s = mem();
  s.m.set(V2_STORAGE_KEY, JSON.stringify(v2));
  expect(createStore(s).load()).toEqual({ ...v2, version: 14, unlocked: both, multiplication: initialMultiplication, ...v6Extras, ...v7Extras, ...v9Extras, ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

test('v2 player below the threshold keeps subtraction', () => {
  const s = mem();
  s.m.set(V2_STORAGE_KEY, JSON.stringify({ ...v2, addition: { level: 1, window: [], calibrationLeft: 0 } }));
  expect(createStore(s).load().unlocked).toEqual(both);
});

test('v2 is preferred over v1, and both old keys are left untouched by save', () => {
  const s = mem();
  s.m.set(LEGACY_STORAGE_KEY, JSON.stringify(v1));
  s.m.set(V2_STORAGE_KEY, JSON.stringify(v2));
  const store = createStore(s);
  expect(store.load().total).toBe(75);
  store.save(store.load());
  expect(JSON.parse(s.m.get(V2_STORAGE_KEY)!)).toEqual(v2);
  expect(JSON.parse(s.m.get(LEGACY_STORAGE_KEY)!)).toEqual(v1);
  expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toMatchObject({ version: 14, total: 75 });
});

test('migration is stable across reloads before a save, and loading writes nothing', () => {
  const s = mem();
  s.m.set(LEGACY_STORAGE_KEY, JSON.stringify(v1));
  expect(createStore(s).load()).toEqual(createStore(s).load());
  expect([...s.m.keys()]).toEqual([LEGACY_STORAGE_KEY]);
  expect(JSON.parse(s.m.get(LEGACY_STORAGE_KEY)!)).toEqual(v1);
});

test('saving a migrated record writes v5 to the new key and leaves the v1 record for rollback', () => {
  const s = mem();
  s.m.set(LEGACY_STORAGE_KEY, JSON.stringify(v1));
  const store = createStore(s);
  store.save({ ...store.load(), streak: 59, bestStreak: 61, total: 62 });
  expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toMatchObject({ version: 14, total: 62, streak: 59 });
  expect(JSON.parse(s.m.get(LEGACY_STORAGE_KEY)!)).toEqual(v1);
  expect(createStore(s).load()).toMatchObject({ total: 62, streak: 59 });
});

test('migrates a v3 record, keeping unlocked exactly as-is', () => {
  const s = mem();
  const v3 = { ...defaultProgress(), version: 3, unlocked: ['addition', 'subtraction'] };
  delete (v3 as any).multiplication;
  s.m.set(V3_STORAGE_KEY, JSON.stringify(v3));
  const loaded = createStore(s).load();
  expect(loaded).toEqual({ ...v3, version: 14, multiplication: { level: 1, window: [], calibrationLeft: 10 }, ...v9Extras, ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

test('v3 is preferred over v2/v1, and all older keys are left untouched by save', () => {
  const s = mem();
  const v3 = { ...defaultProgress(), version: 3, unlocked: ['addition', 'subtraction'], total: 90 };
  delete (v3 as any).multiplication;
  s.m.set(V3_STORAGE_KEY, JSON.stringify(v3));
  const store = createStore(s);
  store.save(store.load());
  expect(JSON.parse(s.m.get(V3_STORAGE_KEY)!)).toEqual(v3);
  expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toMatchObject({ version: 14, total: 90 });
});

test('an invalid v5 record falls back to the older records rather than defaults', () => {
  const s = mem();
  s.m.set(LEGACY_STORAGE_KEY, JSON.stringify(v1));
  s.m.set(STORAGE_KEY, 'not json');
  expect(createStore(s).load()).toEqual({ ...v1, version: 14, total: 61, unlocked: both, multiplication: initialMultiplication, ...v6Extras, ...v7Extras, ...v9Extras, ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

test('an invalid v5 record falls back to a valid v3 record rather than defaults', () => {
  const s = mem();
  const v3 = { ...defaultProgress(), version: 3, unlocked: ['addition', 'subtraction'], total: 42 };
  delete (v3 as any).multiplication;
  s.m.set(V3_STORAGE_KEY, JSON.stringify(v3));
  s.m.set(STORAGE_KEY, 'not json');
  expect(createStore(s).load()).toEqual({ ...v3, version: 14, multiplication: initialMultiplication, ...v9Extras, ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

test('round-trips', () => {
  const s = mem();
  const p = { ...defaultProgress(), streak: 3, muted: true };
  createStore(s).save(p);
  expect(createStore(s).load()).toEqual(p);
});

test('round-trips a record with multiplication unlocked and in progress', () => {
  const s = mem();
  const p = {
    ...defaultProgress(),
    unlocked: ['addition', 'subtraction', 'multiplication'] as OpKey[],
    multiplication: { level: 3, window: [1, 0.5], calibrationLeft: 0 },
  };
  createStore(s).save(p);
  expect(createStore(s).load()).toEqual(p);
});

test('a valid v5 record wins over a valid v3 record', () => {
  const s = mem();
  const v4 = { ...defaultProgress(), total: 5 };
  const v3 = { ...defaultProgress(), version: 3, unlocked: ['addition', 'subtraction'], total: 99 };
  delete (v3 as any).multiplication;
  s.m.set(STORAGE_KEY, JSON.stringify(v4));
  s.m.set(V3_STORAGE_KEY, JSON.stringify(v3));
  expect(createStore(s).load()).toEqual(v4);
});

/** A v4 save from the build where multiplication levels 7-9 were facts 6-9, 2-digit × 2-9, 3-digit × 2-5. */
const v4Record = (multiplication: { level: number; window: number[]; calibrationLeft: number }) => ({
  ...defaultProgress(),
  version: 4,
  unlocked: ['addition', 'subtraction', 'multiplication'],
  addition: { level: 7, window: [1, 0.9], calibrationLeft: 0 },
  subtraction: { level: 6, window: [0.8], calibrationLeft: 0 },
  multiplication,
  streak: 4, bestStreak: 30, total: 210,
});

test.each([
  [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6],
  [7, 7], // facts 6-9 → 2-digit × 2-5: she hasn't met the multi-digit levels yet, so start there
  [8, 7], // 2-digit × 2-9 → 2-digit × 2-5
  [9, 8], // 3-digit × 2-5 → its new home at level 8
])('a v4 multiplication level %i becomes level %i', (from, to) => {
  const s = mem();
  s.m.set(V4_STORAGE_KEY, JSON.stringify(v4Record({ level: from, window: [1, 1, 0.5], calibrationLeft: 3 })));
  expect(createStore(s).load().multiplication.level).toBe(to);
});

test('levels 1-6 keep their window; reordered levels start a fresh window, since its scores were for other problems', () => {
  const load = (level: number) => {
    const s = mem();
    s.m.set(V4_STORAGE_KEY, JSON.stringify(v4Record({ level, window: [1, 1, 0.5], calibrationLeft: 3 })));
    return createStore(s).load().multiplication;
  };
  expect(load(6)).toEqual({ level: 6, window: [1, 1, 0.5], calibrationLeft: 3 });
  for (const level of [7, 8, 9]) expect(load(level)).toMatchObject({ window: [], calibrationLeft: 3 });
});

test('migrates a v4 record, keeping every other field exactly', () => {
  const s = mem();
  const v4 = v4Record({ level: 8, window: [1], calibrationLeft: 0 });
  s.m.set(V4_STORAGE_KEY, JSON.stringify(v4));
  expect(createStore(s).load()).toEqual({ ...v4, version: 14, multiplication: { level: 7, window: [], calibrationLeft: 0 }, ...v9Extras, ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

test('v4 is preferred over v3, and the v4 key is left untouched by save (safe rollback)', () => {
  const s = mem();
  const v4 = v4Record({ level: 9, window: [], calibrationLeft: 0 });
  const v3 = { ...defaultProgress(), version: 3, unlocked: ['addition', 'subtraction'], total: 99 };
  delete (v3 as any).multiplication;
  s.m.set(V4_STORAGE_KEY, JSON.stringify(v4));
  s.m.set(V3_STORAGE_KEY, JSON.stringify(v3));
  const store = createStore(s);
  store.save(store.load());
  expect(JSON.parse(s.m.get(V4_STORAGE_KEY)!)).toEqual(v4);
  expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toMatchObject({ version: 14, total: 210, multiplication: { level: 8 } });
});

test('an invalid v5 record falls back to a valid v4 record rather than defaults', () => {
  const s = mem();
  s.m.set(V4_STORAGE_KEY, JSON.stringify(v4Record({ level: 3, window: [], calibrationLeft: 0 })));
  s.m.set(STORAGE_KEY, 'not json');
  expect(createStore(s).load()).toMatchObject({ version: 14, total: 210, multiplication: { level: 3 } });
});

test('missing key → defaults', () => expect(createStore(mem()).load()).toEqual(defaultProgress()));

test.each([
  'not json', '{"version":2}', 'null', '[]',
  JSON.stringify({ ...defaultProgress(), addition: { level: 12, window: [], calibrationLeft: 0 } }),
  JSON.stringify({ ...defaultProgress(), addition: { level: 3, window: [2], calibrationLeft: 0 } }),
  JSON.stringify({ ...defaultProgress(), addition: { level: 3, window: [1, 1, 1, 1, 1, 1], calibrationLeft: 0 } }),
  JSON.stringify({ ...defaultProgress(), subtraction: { level: 3.5, window: [], calibrationLeft: 0 } }),
  JSON.stringify({ ...defaultProgress(), subtraction: { level: 3, window: [], calibrationLeft: 11 } }),
  JSON.stringify({ ...defaultProgress(), streak: -1 }),
  JSON.stringify({ ...defaultProgress(), muted: 'yes' }),
  JSON.stringify({ ...defaultProgress(), total: -1 }),
  JSON.stringify({ ...defaultProgress(), total: 1.5 }),
  JSON.stringify({ ...defaultProgress(), total: '3' }),
  JSON.stringify({ ...defaultProgress(), total: undefined }), // v2 without total
  JSON.stringify({ ...v1, addition: { level: 12, window: [], calibrationLeft: 0 } }), // invalid v1 isn't migrated
  JSON.stringify({ ...v1, version: 6 }),
  JSON.stringify({ ...defaultProgress(), unlocked: [] }),
  JSON.stringify({ ...defaultProgress(), unlocked: ['subtraction'] }), // addition missing
  JSON.stringify({ ...defaultProgress(), unlocked: ['addition', 'addition'] }),
  JSON.stringify({ ...defaultProgress(), unlocked: ['addition', 'fractions'] }),
  JSON.stringify({ ...defaultProgress(), unlocked: 'addition' }),
  JSON.stringify({ ...defaultProgress(), multiplication: undefined }), // missing multiplication
  JSON.stringify({ ...defaultProgress(), multiplication: { level: 12, window: [], calibrationLeft: 0 } }), // out of range
  JSON.stringify({ ...defaultProgress(), unlocked: ['multiplication'] }), // addition missing
  JSON.stringify({ ...defaultProgress(), division: undefined }), // missing division
  JSON.stringify({ ...defaultProgress(), division: { level: 0, window: [], calibrationLeft: 0 } }),
  JSON.stringify({ ...defaultProgress(), unlocked: ['addition', 'division', 'division'] }),
  JSON.stringify({ ...defaultProgress(), welcome: undefined }), // missing welcome
  JSON.stringify({ ...defaultProgress(), unlocked: ['addition', 'division'], welcome: { op: 'division', left: 4 } }),
  JSON.stringify({ ...defaultProgress(), unlocked: ['addition', 'division'], welcome: { op: 'division', left: -1 } }),
  JSON.stringify({ ...defaultProgress(), unlocked: ['addition', 'division'], welcome: { op: 'division', left: 1.5 } }),
  JSON.stringify({ ...defaultProgress(), welcome: { op: 'fractions', left: 2 } }),
  JSON.stringify({ ...defaultProgress(), welcome: { op: 'division', left: 2 } }), // welcome op not unlocked
  JSON.stringify({ ...defaultProgress(), welcome: 'division' }),
])('invalid stored value %s → defaults', raw => {
  const s = mem();
  s.m.set(STORAGE_KEY, raw);
  expect(createStore(s).load()).toEqual(defaultProgress());
});

test('window containing NaN (stored as null) → defaults', () => {
  const s = mem();
  s.m.set(STORAGE_KEY, JSON.stringify({ ...defaultProgress(), addition: { level: 3, window: [NaN], calibrationLeft: 0 } }));
  expect(createStore(s).load()).toEqual(defaultProgress());
});

test('throwing storage and null storage do not crash', () => {
  const bad = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
  expect(createStore(bad).load()).toEqual(defaultProgress());
  expect(() => createStore(bad).save(defaultProgress())).not.toThrow();
  const s = createStore(null);
  const p = { ...defaultProgress(), streak: 2 };
  s.save(p);
  expect(s.load()).toEqual(p);
});

/** A v5 save from the build before division: all three ops unlocked, multiplication mid-ladder. */
const v5Record = {
  version: 5,
  unlocked: ['addition', 'subtraction', 'multiplication'],
  addition: { level: 8, window: [1, 0.9], calibrationLeft: 0 },
  subtraction: { level: 6, window: [0.8], calibrationLeft: 0 },
  multiplication: { level: 4, window: [1, 0.5, 1], calibrationLeft: 0 },
  streak: 2, bestStreak: 41, total: 380, muted: true, installTipShown: true,
};

test('migrates a realistic v5 record, keeping everything and adding division unstarted', () => {
  const s = mem();
  s.m.set(V5_STORAGE_KEY, JSON.stringify(v5Record));
  expect(createStore(s).load()).toEqual({ ...v5Record, version: 14, ...v6Extras, ...v7Extras, ...v9Extras, ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

test('saving after a v5 upgrade writes only the v6 key and leaves the v5 string byte-identical', () => {
  const s = mem();
  const raw = JSON.stringify(v5Record);
  s.m.set(V5_STORAGE_KEY, raw);
  const store = createStore(s);
  store.save(store.load());
  expect(s.m.get(V5_STORAGE_KEY)).toBe(raw);
  expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toMatchObject({ version: 14, total: 380 });
  expect([...s.m.keys()].sort()).toEqual([STORAGE_KEY, V5_STORAGE_KEY].sort());
});

test('an invalid v6 record falls back to a valid v5 record', () => {
  const s = mem();
  s.m.set(V5_STORAGE_KEY, JSON.stringify(v5Record));
  s.m.set(STORAGE_KEY, JSON.stringify({ ...defaultProgress(), welcome: { op: 'division', left: 9 } }));
  expect(createStore(s).load()).toMatchObject({ version: 14, total: 380 });
});

test('round-trips a record with division unlocked and a welcome under way', () => {
  const s = mem();
  const p = {
    ...defaultProgress(),
    unlocked: ['addition', 'subtraction', 'multiplication', 'division'] as OpKey[],
    multiplication: { level: 5, window: [1], calibrationLeft: 0 },
    division: { level: 2, window: [], calibrationLeft: 7 },
    welcome: { op: 'division' as OpKey, left: 2 },
  };
  createStore(s).save(p);
  expect(createStore(s).load()).toEqual(p);
});

/** A v6 save from the build before the day streak. */
const v6Record = { ...v5Record, version: 6, unlocked: ['addition', 'subtraction', 'multiplication', 'division'],
  division: { level: 3, window: [1], calibrationLeft: 0 }, welcome: { op: 'division', left: 1 } };

test('migrates a realistic v6 record, keeping everything and adding no days yet', () => {
  const s = mem();
  s.m.set(V6_STORAGE_KEY, JSON.stringify(v6Record));
  expect(createStore(s).load()).toEqual({ ...v6Record, version: 14, ...v7Extras, ...v9Extras, ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

test('saving after a v6 upgrade writes only the v8 key and leaves the v6 string byte-identical', () => {
  const s = mem();
  const raw = JSON.stringify(v6Record);
  s.m.set(V6_STORAGE_KEY, raw);
  const store = createStore(s);
  store.save(store.load());
  expect(s.m.get(V6_STORAGE_KEY)).toBe(raw);
  expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toMatchObject({ version: 14, total: 380, day: initialDayStreak() });
  expect([...s.m.keys()].sort()).toEqual([STORAGE_KEY, V6_STORAGE_KEY].sort());
});

test('an invalid v8 record falls back to a valid v6 record', () => {
  const s = mem();
  s.m.set(V6_STORAGE_KEY, JSON.stringify(v6Record));
  s.m.set(STORAGE_KEY, JSON.stringify({ ...defaultProgress(), hiddenAt: 'x' }));
  expect(createStore(s).load()).toMatchObject({ version: 14, total: 380 });
});

test.each([
  { day: { ...initialDayStreak(), date: '2026-13-01x' } },
  { day: { ...initialDayStreak(), lastDone: 20261111 } },
  { day: { ...initialDayStreak(), right: -1 } },
  { day: { ...initialDayStreak(), days: 1.5 } },
  { day: { ...initialDayStreak(), practised: -1 } },
  { day: { ...initialDayStreak(), practised: 1.5 } },
  { day: { date: null, right: 0, days: 0, lastDone: null } },
  { day: undefined },
  { hiddenAt: 'x' },
  { hiddenAt: undefined },
])('a v8 record with bad day-streak fields is not loaded: %o', bad => {
  const s = mem();
  s.m.set(STORAGE_KEY, JSON.stringify({ ...defaultProgress(), total: 5, ...bad }));
  expect(createStore(s).load()).toEqual(defaultProgress());
});

test('a reload mid-day keeps the day count and when the app was hidden', () => {
  const s = mem();
  const p = { ...defaultProgress(), day: { date: '2026-11-11', right: 6, days: 3, lastDone: '2026-11-10', practised: 3 }, hiddenAt: 1_762_870_000_000 };
  createStore(s).save(p);
  expect(createStore(s).load()).toEqual(p);
});

/** A v7 save from the day-streak build: no days practised yet. */
const v7Record = { ...v6Record, version: 7, day: { date: '2026-11-11', right: 3, days: 6, lastDone: '2026-11-10' }, hiddenAt: 1_762_870_000_000 };

test('migrates a realistic v7 record, starting days practised at its days in a row', () => {
  const s = mem();
  s.m.set(V7_STORAGE_KEY, JSON.stringify(v7Record));
  expect(createStore(s).load()).toEqual({ ...v7Record, version: 14, day: { ...v7Record.day, practised: 6 }, ...v9Extras, ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

test('saving after a v7 upgrade writes only the v8 key and leaves the v7 string byte-identical', () => {
  const s = mem();
  const raw = JSON.stringify(v7Record);
  s.m.set(V7_STORAGE_KEY, raw);
  const store = createStore(s);
  store.save(store.load());
  expect(s.m.get(V7_STORAGE_KEY)).toBe(raw);
  expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toMatchObject({ version: 14, total: 380, day: { days: 6, practised: 6 } });
  expect([...s.m.keys()].sort()).toEqual([STORAGE_KEY, V7_STORAGE_KEY].sort());
});

test.each([-1, 1.5, undefined])('a v8 record with days practised %s falls back to a valid v7 record', practised => {
  const s = mem();
  s.m.set(V7_STORAGE_KEY, JSON.stringify(v7Record));
  s.m.set(STORAGE_KEY, JSON.stringify({ ...v7Record, version: 14, day: { ...v7Record.day, practised }, ...v9Extras, ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras }));
  expect(createStore(s).load()).toMatchObject({ version: 14, day: { days: 6, practised: 6 } });
});

test('a v7 record with a bad day is not migrated', () => {
  const s = mem();
  s.m.set(V7_STORAGE_KEY, JSON.stringify({ ...v7Record, day: { ...v7Record.day, days: -2 } }));
  expect(createStore(s).load()).toEqual(defaultProgress());
});

/** A v8 save from the build before Robo's world. */
const v8Record = { ...v7Record, version: 8, day: { ...v7Record.day, practised: 6 } };

test('a v8 record loads as v10 with an empty world and stage-1 shapes and every other field unchanged', () => {
  const s = mem();
  s.m.set(V8_STORAGE_KEY, JSON.stringify(v8Record));
  expect(createStore(s).load()).toEqual({ ...v8Record, version: 14, world: initialWorld(), ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

test('a valid v10 record round-trips, world and all', () => {
  const s = mem();
  const p = { ...defaultProgress(), total: 40, world: { items: [{ kind: 'mountain' as const, area: 0, x: 100, y: 90 }, { kind: 'tree' as const, area: 0, x: 20, y: 200 }], picksUsed: 2, offer: ['lake', 'house', 'bush'] as ('lake' | 'house' | 'bush')[] } };
  createStore(s).save(p);
  expect(createStore(s).load()).toEqual(p);
});

test('a v10 record with a corrupt world is rejected and loading falls back to v8, then to defaults', () => {
  const s = mem();
  const bad = { ...defaultProgress(), world: { items: [{ kind: 'mountain', area: 0, x: 5, y: 120 }], picksUsed: 0, offer: null } };
  s.m.set(STORAGE_KEY, JSON.stringify(bad));
  expect(createStore(s).load()).toEqual(defaultProgress());
  s.m.set(V8_STORAGE_KEY, JSON.stringify(v8Record));
  expect(createStore(s).load()).toEqual({ ...v8Record, version: 14, world: initialWorld(), ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
  s.m.set(STORAGE_KEY, JSON.stringify({ ...defaultProgress(), world: undefined }));
  expect(createStore(s).load()).toMatchObject({ total: 380 });
});

test.each([
  ['a bad kind', ['tree', 'dragon', 'bush']],
  ['two kinds', ['tree', 'bush']],
  ['duplicates', ['tree', 'tree', 'bush']],
  ['not an array', 'tree'],
])('a v10 record whose offer has %s loads with offer null and everything else intact', (_, offer) => {
  const s = mem();
  const world = { items: [{ kind: 'tree', area: 0, x: 20, y: 200 }], picksUsed: 1, offer };
  const p = { ...defaultProgress(), total: 40, world };
  s.m.set(STORAGE_KEY, JSON.stringify(p));
  s.m.set(V8_STORAGE_KEY, JSON.stringify(v8Record));
  expect(createStore(s).load()).toEqual({ ...p, world: { ...world, offer: null } });
});

test('a v10 record with a bad item still falls back even when its offer is also bad', () => {
  const s = mem();
  const world = { items: [{ kind: 'mountain', area: 0, x: 5, y: 120 }], picksUsed: 0, offer: ['tree'] };
  s.m.set(STORAGE_KEY, JSON.stringify({ ...defaultProgress(), world }));
  s.m.set(V8_STORAGE_KEY, JSON.stringify(v8Record));
  expect(createStore(s).load()).toEqual({ ...v8Record, version: 14, world: initialWorld(), ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

test('saving after a v8 upgrade writes only the v10 key and leaves the v8 string byte-identical', () => {
  const s = mem();
  const raw = JSON.stringify(v8Record);
  s.m.set(V8_STORAGE_KEY, raw);
  const store = createStore(s);
  store.save(store.load());
  expect(s.m.get(V8_STORAGE_KEY)).toBe(raw);
  expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toMatchObject({ version: 14, total: 380, world: initialWorld(), ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
  expect([...s.m.keys()].sort()).toEqual([STORAGE_KEY, V8_STORAGE_KEY].sort());
});

test.each([
  ['v7', V7_STORAGE_KEY, v7Record], ['v6', V6_STORAGE_KEY, v6Record], ['v5', V5_STORAGE_KEY, v5Record],
  ['v4', V4_STORAGE_KEY, v4Record({ level: 3, window: [], calibrationLeft: 0 })],
  ['v2', V2_STORAGE_KEY, v2], ['v1', LEGACY_STORAGE_KEY, v1],
])('a %s record still reaches v10 with an empty world and stage-1 shapes', (_, key, record) => {
  const s = mem();
  s.m.set(key, JSON.stringify(record));
  expect(createStore(s).load()).toMatchObject({ version: 14, world: initialWorld(), ...v10Extras, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

/** A v9 save from the build before blank shapes. */
const v9Record = { ...v8Record, version: 9, world: { items: [{ kind: 'tree', area: 0, x: 20, y: 200 }], picksUsed: 1, offer: null } };

test('a v9 record loads as v10 with every field kept and both shape ladders at stage 1, calibrating', () => {
  const s = mem();
  s.m.set(V9_STORAGE_KEY, JSON.stringify(v9Record));
  expect(createStore(s).load()).toEqual({ ...v9Record, version: 14, shapes: initialShapes, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

test('saving after a v9 upgrade writes only the v10 key and leaves the v9 string byte-identical', () => {
  const s = mem();
  const raw = JSON.stringify(v9Record);
  s.m.set(V9_STORAGE_KEY, raw);
  const store = createStore(s);
  store.save(store.load());
  expect(s.m.get(V9_STORAGE_KEY)).toBe(raw);
  expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toMatchObject({ version: 14, total: 380, shapes: initialShapes, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
  expect([...s.m.keys()].sort()).toEqual([STORAGE_KEY, V9_STORAGE_KEY].sort());
});

test.each([
  ['a bad kind', ['tree', 'dragon', 'bush']],
  ['duplicates', ['tree', 'tree', 'bush']],
  ['not an array', 'tree'],
])('a v9 record whose offer has %s is repaired and upgraded to v10 with her items kept', (_, offer) => {
  const s = mem();
  const world = { ...v9Record.world, offer };
  s.m.set(V9_STORAGE_KEY, JSON.stringify({ ...v9Record, world }));
  expect(createStore(s).load()).toEqual({ ...v9Record, version: 14, world: { ...world, offer: null }, shapes: initialShapes, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

test('a valid v10 record with moved shape ladders round-trips', () => {
  const s = mem();
  const p = { ...defaultProgress(), shapes: { addition: { level: 3, window: [1, 0.5], calibrationLeft: 4 }, subtraction: { level: 2, window: [], calibrationLeft: 0 } } };
  createStore(s).save(p);
  expect(createStore(s).load()).toEqual(p);
});

test.each([
  ['a shape stage of 4', { addition: { level: 4, window: [], calibrationLeft: 0 }, subtraction: initialShapes.subtraction }],
  ['a missing entry', { addition: initialShapes.addition }],
  ['no shapes', undefined],
])('a v11 record with %s is rejected and loading falls back to v9, then to defaults', (_, shapes) => {
  const s = mem();
  s.m.set(STORAGE_KEY, JSON.stringify({ ...defaultProgress(), shapes }));
  expect(createStore(s).load()).toEqual(defaultProgress());
  s.m.set(V9_STORAGE_KEY, JSON.stringify(v9Record));
  expect(createStore(s).load()).toEqual({ ...v9Record, version: 14, shapes: initialShapes, ...v11Extras, ...v12Extras, ...v13Extras, ...v14Extras });
});

/** A v10 save from the build before block problems. */
const v10Record = { ...v9Record, version: 10, ...v10Extras };

test('a v10 record loads as v11 with every field kept and both block ladders at stage 1, calibrating', () => {
  const s = mem();
  s.m.set(V10_STORAGE_KEY, JSON.stringify(v10Record));
  expect(createStore(s).load()).toEqual({ ...v10Record, version: 14, blocks: initialShapes, numbers: freshNumbers, money: freshMoney, ...v14Extras });
});

test('loading a v10 record never writes the v10 key; save writes only the v11 key', () => {
  const s = mem();
  const raw = JSON.stringify(v10Record);
  s.m.set(V10_STORAGE_KEY, raw);
  const store = createStore(s);
  store.save(store.load());
  expect(s.m.get(V10_STORAGE_KEY)).toBe(raw);
  expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toMatchObject({ version: 14, total: 380, blocks: initialShapes, numbers: freshNumbers, money: freshMoney });
  expect([...s.m.keys()].sort()).toEqual([STORAGE_KEY, V10_STORAGE_KEY].sort());
});

test('a v11 record with moved block ladders round-trips', () => {
  const s = mem();
  const p = { ...defaultProgress(), blocks: { addition: { level: 3, window: [1, 0.5], calibrationLeft: 4 }, subtraction: { level: 2, window: [], calibrationLeft: 0 } } };
  createStore(s).save(p);
  expect(createStore(s).load()).toEqual(p);
});

test.each([
  ['a block stage of 4', { addition: { level: 4, window: [], calibrationLeft: 0 }, subtraction: initialShapes.subtraction }],
  ['a missing entry', { addition: initialShapes.addition }],
  ['no blocks', undefined],
])('a v11 record with %s is rejected and loading falls back to v10, then to defaults', (_, blocks) => {
  const s = mem();
  s.m.set(STORAGE_KEY, JSON.stringify({ ...defaultProgress(), blocks }));
  expect(createStore(s).load()).toEqual(defaultProgress());
  s.m.set(V10_STORAGE_KEY, JSON.stringify(v10Record));
  expect(createStore(s).load()).toEqual({ ...v10Record, version: 14, blocks: initialShapes, numbers: freshNumbers, money: freshMoney, ...v14Extras });
});

/** A v11 save from the build before number sense, with non-default fields throughout. */
const v11Record = {
  ...v10Record,
  version: 11,
  addition: { level: 5, window: [1, 0.8], calibrationLeft: 0 },
  world: { items: [{ kind: 'tree', area: 0, x: 20, y: 200 }], picksUsed: 1, offer: null },
  shapes: { addition: { level: 2, window: [1], calibrationLeft: 3 }, subtraction: initialShapes.subtraction },
  blocks: { addition: { level: 3, window: [1, 0.5], calibrationLeft: 4 }, subtraction: { level: 2, window: [], calibrationLeft: 0 } },
};

test('v13 key and defaults', () => {
  expect(STORAGE_KEY).toBe('math-practice-progress-v14');
  expect(V13_STORAGE_KEY).toBe('math-practice-progress-v13');
  expect(V12_STORAGE_KEY).toBe('math-practice-progress-v12');
  expect(defaultProgress()).toMatchObject({ version: 14, numbers: freshNumbers, money: freshMoney });
  expect(defaultProgress().money.level).toBe(2);
});

test('a v11 record loads as v13 with every field kept and both number ladders fresh', () => {
  const s = mem();
  s.m.set(V11_STORAGE_KEY, JSON.stringify(v11Record));
  expect(createStore(s).load()).toEqual({ ...v11Record, version: 14, numbers: freshNumbers, money: freshMoney, ...v14Extras });
});

test('loading a v11 record never writes the v11 key; save writes only the v13 key', () => {
  const s = mem();
  const raw = JSON.stringify(v11Record);
  s.m.set(V11_STORAGE_KEY, raw);
  const store = createStore(s);
  store.save(store.load());
  expect(s.m.get(V11_STORAGE_KEY)).toBe(raw);
  expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toMatchObject({ version: 14, numbers: freshNumbers, money: freshMoney });
  expect([...s.m.keys()].sort()).toEqual([STORAGE_KEY, V11_STORAGE_KEY].sort());
});

test('a v13 record with moved number ladders round-trips', () => {
  const s = mem();
  const p = { ...defaultProgress(), numbers: { skip: { level: 3, window: [1, 0.5], calibrationLeft: 0 }, place: { level: 2, window: [], calibrationLeft: 4 } } };
  createStore(s).save(p);
  expect(createStore(s).load()).toEqual(p);
});

test.each([
  ['a skip stage of 4', { skip: { level: 4, window: [], calibrationLeft: 0 }, place: freshNumbers.place }],
  ['a missing entry', { skip: freshNumbers.skip }],
  ['no numbers', undefined],
])('a v13 record with %s is rejected and loading falls back to v11, then to defaults', (_, numbers) => {
  const s = mem();
  s.m.set(STORAGE_KEY, JSON.stringify({ ...defaultProgress(), numbers }));
  expect(createStore(s).load()).toEqual(defaultProgress());
  s.m.set(V11_STORAGE_KEY, JSON.stringify(v11Record));
  expect(createStore(s).load()).toEqual({ ...v11Record, version: 14, numbers: freshNumbers, money: freshMoney, ...v14Extras });
});

test('a v10 record upgrades through both steps', () => {
  const s = mem();
  s.m.set(V10_STORAGE_KEY, JSON.stringify(v10Record));
  expect(createStore(s).load()).toEqual({ ...v10Record, version: 14, blocks: initialShapes, numbers: freshNumbers, money: freshMoney, ...v14Extras });
});

test('storage that is null or throws still gives defaults', () => {
  expect(createStore(null).load()).toEqual(defaultProgress());
  const boom = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('x'); } };
  const store = createStore(boom);
  expect(store.load()).toEqual(defaultProgress());
  expect(() => store.save(defaultProgress())).not.toThrow();
});

const v12Record = { ...v11Record, version: 12, numbers: { skip: { level: 3, window: [1, 0.5], calibrationLeft: 0 }, place: { level: 2, window: [], calibrationLeft: 4 } } };

test('a valid v12 save upgrades to v13 with money at level 2 and everything else unchanged', () => {
  const s = mem();
  s.m.set(V12_STORAGE_KEY, JSON.stringify(v12Record));
  expect(createStore(s).load()).toEqual({ ...v12Record, version: 14, money: { level: 2, window: [], calibrationLeft: 10 }, ...v14Extras });
});

test('loading a v12 save never writes the v12 key; save writes only the v13 key', () => {
  const s = mem();
  const raw = JSON.stringify(v12Record);
  s.m.set(V12_STORAGE_KEY, raw);
  const store = createStore(s);
  store.save(store.load());
  expect(s.m.get(V12_STORAGE_KEY)).toBe(raw);
  expect(JSON.parse(s.m.get(STORAGE_KEY)!)).toMatchObject({ version: 14, money: freshMoney, ...v14Extras });
  expect([...s.m.keys()].sort()).toEqual([STORAGE_KEY, V12_STORAGE_KEY].sort());
});

test('a v13 record with a moved money ladder round-trips', () => {
  const s = mem();
  const p = { ...defaultProgress(), money: { level: 3, window: [1, 0.6], calibrationLeft: 4 } };
  createStore(s).save(p);
  expect(createStore(s).load()).toEqual(p);
});

test.each([
  ['a money level of 5', { level: 5, window: [], calibrationLeft: 0 }],
  ['a money level of 0', { level: 0, window: [], calibrationLeft: 0 }],
  ['no money', undefined],
])('a v13 record with %s is rejected and loading falls back to v12', (_, money) => {
  const s = mem();
  s.m.set(STORAGE_KEY, JSON.stringify({ ...defaultProgress(), money }));
  expect(createStore(s).load()).toEqual(defaultProgress());
  s.m.set(V12_STORAGE_KEY, JSON.stringify(v12Record));
  expect(createStore(s).load()).toEqual({ ...v12Record, version: 14, money: freshMoney, ...v14Extras });
});

test('a v13 record at money level 4 round-trips (no version bump for level 4)', () => {
  const s = mem();
  const p = { ...defaultProgress(), money: { level: 4, window: [1, 1], calibrationLeft: 0 } };
  createStore(s).save(p);
  expect(createStore(s).load()).toEqual(p);
});

// ---- v13 -> v14: the dollars ladder ----
const v13Record = { ...v12Record, version: 13, money: { level: 2, window: [], calibrationLeft: 10 } };

test('a valid v13 save upgrades to v14 with dollars off and everything else unchanged (her real save: money level 2)', () => {
  const s = mem();
  s.m.set(V13_STORAGE_KEY, JSON.stringify(v13Record));
  expect(createStore(s).load()).toEqual({ ...v13Record, version: 14, ...v14Extras });
});

test.each([3, 4])('a v13 save at money level %i upgrades with dollars on', level => {
  const s = mem();
  s.m.set(V13_STORAGE_KEY, JSON.stringify({ ...v13Record, money: { level, window: [], calibrationLeft: 0 } }));
  expect(createStore(s).load()).toMatchObject({ version: 14, dollarsOn: true, dollars: { level: 1, window: [], calibrationLeft: 10 } });
});

test('loading a v13 save never writes the v13 key; save writes only the v14 key', () => {
  const s = mem();
  const raw = JSON.stringify(v13Record);
  s.m.set(V13_STORAGE_KEY, raw);
  const store = createStore(s);
  store.save(store.load());
  expect(s.m.get(V13_STORAGE_KEY)).toBe(raw);
  expect([...s.m.keys()].sort()).toEqual([STORAGE_KEY, V13_STORAGE_KEY].sort());
});

test('a v14 record with dollars at level 3 and on round-trips', () => {
  const s = mem();
  const p = { ...defaultProgress(), dollars: { level: 3, window: [1, 0.6], calibrationLeft: 0 }, dollarsOn: true };
  createStore(s).save(p);
  expect(createStore(s).load()).toEqual(p);
});

test.each([
  ['dollars at level 4', { dollars: { level: 4, window: [], calibrationLeft: 0 }, dollarsOn: true }],
  ['dollars at level 0', { dollars: { level: 0, window: [], calibrationLeft: 0 }, dollarsOn: true }],
  ['no dollars', { dollars: undefined, dollarsOn: true }],
  ['dollarsOn as a string', { dollars: { level: 1, window: [], calibrationLeft: 10 }, dollarsOn: 'yes' }],
  ['no dollarsOn', { dollars: { level: 1, window: [], calibrationLeft: 10 }, dollarsOn: undefined }],
])('a v14 record with %s is rejected and loading falls back to v13', (_, bad) => {
  const s = mem();
  s.m.set(STORAGE_KEY, JSON.stringify({ ...defaultProgress(), ...bad }));
  expect(createStore(s).load()).toEqual(defaultProgress());
  s.m.set(V13_STORAGE_KEY, JSON.stringify(v13Record));
  expect(createStore(s).load()).toEqual({ ...v13Record, version: 14, ...v14Extras });
});

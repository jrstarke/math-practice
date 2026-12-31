import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import { mulberry32 } from './core/rng';
import type { OpKey } from './core/progress';
import { createStore } from './storage';
import { mountApp } from './ui/app';
import { createSound } from './ui/sound';

function safeLocalStorage(): Storage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** Dev only (stripped from builds): ?roboRng=<0..1> makes Robo's random picks fixed, so the layout check can play a
 * chosen celebration. Style k of a group of n (fresh memory) is (k + 0.5) / n. */
function devRoboRng(): (() => number) | undefined {
  if (!import.meta.env.DEV) return undefined;
  const v = Number(new URLSearchParams(location.search).get('roboRng') ?? NaN);
  return v >= 0 && v < 1 ? () => v : undefined;
}

/** Dev only (stripped from builds): ?shapeShare=<0..1>, ?blockShare=<0..1> and ?numberShare=<0..1> and ?moneyShare=<0..1> set the share of problems
 * that are blank shapes, base-ten blocks, number sense or coins (1 for all of them, 0 for none), so the layout check can reach them;
 * ?factorShare=<0..1> is the share of stacked divisions shown as a missing factor. */
function devShare(name: 'shapeShare' | 'blockShare' | 'numberShare' | 'moneyShare' | 'factorShare'): number | undefined {
  if (!import.meta.env.DEV) return undefined;
  const raw = new URLSearchParams(location.search).get(name);
  if (raw === null || raw === '') return undefined;
  const v = Number(raw);
  return v >= 0 && v <= 1 ? v : undefined;
}

/** Dev only (stripped from builds): ?dollarsOn=1 turns the dollars ladder on without playing coins to level 3. */
function devDollarsOn(): boolean | undefined {
  return import.meta.env.DEV && new URLSearchParams(location.search).get('dollarsOn') === '1' ? true : undefined;
}

/** Dev and the dev site only (never prod): ?only=addition|subtraction|multiplication|division|coins asks just that operation (or just coin problems), for climbing its levels while testing. */
function devOnlyOp(): OpKey | 'coins' | undefined {
  if (!(import.meta.env.DEV || location.hostname.startsWith('math-practice-dev.'))) return undefined;
  const v = new URLSearchParams(location.search).get('only');
  return v === 'addition' || v === 'subtraction' || v === 'multiplication' || v === 'division' || v === 'coins' ? v : undefined;
}

mountApp({
  root: document.getElementById('app')!,
  rng: mulberry32(Date.now()),
  now: () => performance.now(),
  clock: () => Date.now(),
  store: createStore(safeLocalStorage()),
  sound: createSound(),
  version: __APP_VERSION__,
  roboRng: devRoboRng(),
  shapeShare: devShare('shapeShare'),
  factorShare: devShare('factorShare'),
  blockShare: devShare('blockShare'),
  numberShare: devShare('numberShare'),
  moneyShare: devShare('moneyShare'),
  dollarsOn: devDollarsOn(),
  onlyOp: devOnlyOp(),
});

registerSW({
  immediate: true,
  // A home-screen app is usually resumed, not relaunched, so also look for a new version each time it comes back
  // to the foreground. autoUpdate then activates it and reloads; progress is already saved after every answer.
  onRegisteredSW(_url, registration) {
    if (!registration) return;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update().catch(() => {}); // offline: try next time
    });
  },
});

import type { OpState } from '../core/adaptive';
import type { Progress } from '../core/progress';
import { el } from './dom';

const OPS: [string, 'addition' | 'subtraction' | 'multiplication' | 'division'][] = [
  ['Addition', 'addition'], ['Subtraction', 'subtraction'], ['Multiplication', 'multiplication'], ['Division', 'division'],
];

const senseText = (s: OpState) => `stage ${s.level}${s.calibrationLeft > 0 ? `, calibrating ${s.calibrationLeft} left` : ''}`;

/** The read-only rows the panel shows: [label, value]. */
export function debugRows(p: Progress, version?: string): [string, string][] {
  const rows: [string, string][] = [];
  if (version) rows.push(['Version', version]);
  for (const [label, key] of OPS) {
    rows.push([label, `level ${p[key].level}${p.unlocked.includes(key) ? '' : ' (not unlocked)'}`]);
  }
  rows.push(['Shapes (+ / −)', `stage ${p.shapes.addition.level} / ${p.shapes.subtraction.level}`]);
  rows.push(['Blocks (+ / −)', `stage ${p.blocks.addition.level} / ${p.blocks.subtraction.level}`]);
  rows.push(['Skip-counting', senseText(p.numbers.skip)]);
  rows.push(['Place value', senseText(p.numbers.place)]);
  rows.push(['Coins', `level ${p.money.level}${p.money.calibrationLeft > 0 ? `, calibrating ${p.money.calibrationLeft} left` : ''}`]);
  rows.push(['Dollars', p.dollarsOn ? `level ${p.dollars.level}${p.dollars.calibrationLeft > 0 ? `, calibrating ${p.dollars.calibrationLeft} left` : ''}` : 'not started yet']);
  rows.push(['Stars', String(p.total)]);
  rows.push(['Days in a row', String(p.day.days)]);
  rows.push(['World things', String(p.world.items.length)]);
  return rows;
}

/** Copy text to the clipboard; false when the browser refuses. */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) { await navigator.clipboard.writeText(text); return true; }
  } catch { /* fall through to the old way */ }
  try {
    const ta = el('textarea', { readonly: true, style: 'position:fixed;opacity:0;left:-9999px' });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch { return false; }
}

/**
 * The hidden grown-up panel (long-press on mute): her levels, read-only, and a button that copies the full progress
 * JSON. It changes nothing. The app closes it on any tap outside the copy button.
 */
export function createDebugPanel(p: Progress, version: string | undefined, copy: (text: string) => Promise<boolean> = copyText) {
  const status = el('div', { class: 'debug-status', 'aria-live': 'polite' });
  const copyBtn = el('button', { type: 'button', class: 'debug-copy', 'data-role': 'debug-copy' }, 'Copy progress');
  const list = el('dl', { class: 'debug-rows' });
  for (const [k, v] of debugRows(p, version)) list.append(el('dt', {}, k), el('dd', {}, v));
  const panel = el('div', { class: 'debug-panel', 'data-role': 'debug-panel', role: 'dialog', 'aria-label': 'Progress (for grown-ups)' },
    el('div', { class: 'debug-card' }, el('h2', {}, 'Progress'), list, copyBtn, status, el('div', { class: 'debug-hint' }, 'Tap anywhere else to close')));
  async function doCopy() {
    status.textContent = (await copy(JSON.stringify(p))) ? 'Copied!' : 'Could not copy';
  }
  return { el: panel, copyBtn, doCopy };
}

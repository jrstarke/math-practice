import type { Problem } from './types';
import { OPS } from './operations/registry';
import { solveBlock } from './operations/blockHints';
import { solveSense } from './operations/senseHints';
import { solveMoney } from './operations/moneyHints';
import { solveShape } from './operations/shapeHints';
import type { Ghost, Step, RevealState } from './operations/types';

// Re-export for backward compatibility
export type { Ghost, Step, RevealState };

/** Column-by-column worked solution used for hints and Pass (spec §8). `exclude`: a block tap form's choices already tapped wrong; `table`: the coins on a coin build problem's table. */
export function solve(p: Problem, exclude: readonly number[] = [], table: readonly number[] = []): Step[] {
  if (p.money) return solveMoney(p, table);
  if (p.sense) return solveSense(p, exclude);
  if (p.form) return solveBlock(p, exclude);
  if (p.shape) return solveShape(p);
  return OPS[p.op].solve(p);
}

/** Merge the first `count` steps into what should currently be on screen. */
export function revealState(steps: Step[], count: number): RevealState {
  const shown = steps.slice(0, Math.min(count, steps.length));
  const state: RevealState = { column: null, text: '', scratch: {}, ghosts: {}, dimmed: [], solved: false };
  for (const s of shown) {
    state.column = s.column;
    state.text = s.text;
    Object.assign(state.scratch, s.scratch);
    for (const g of s.ghosts) state.ghosts[g.column] = g.digit;
    if (s.dim !== undefined) state.dimmed.push(s.dim);
    if (s.solved) state.solved = true;
    if (s.picture) state.picture = s.picture;
    if (s.frame) state.frame = s.frame;
  }
  return state;
}

/** Return the number of steps to show before reaching a pass-only step (or the end). */
export function hintLimit(steps: Step[]): number {
  const i = steps.findIndex(s => s.passOnly);
  return i === -1 ? steps.length : i;
}

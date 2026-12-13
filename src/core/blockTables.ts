import type { Form, Problem } from './types';

/** The arithmetic levels a block stage's numbers come from. */
export function blockLevelsFor(stage: number): number[] {
  switch (stage) {
    case 1: return [1, 2];
    case 2: return [3, 4];
    case 3: return [5, 6];
    default: return [];
  }
}

export const FORMS: Form[] = ['blocks-number', 'blocks-blocks', 'number-blocks'];

/** True for the forms answered by tapping one of three block pictures. */
export function isTapForm(f: Form | undefined): boolean {
  return f === 'blocks-blocks' || f === 'number-blocks';
}

/** True when the problem is answered by tapping one of three pictures or numbers (a tap block form, or a place-value `worth`). */
export function isTapProblem(p: Problem): boolean {
  return isTapForm(p.form) || p.sense?.style === 'worth';
}

export type Op = '+' | '-' | '×' | '÷';

/** Where the blank sits. With r = resultOf(p): missing-b `a op □ = r`; missing-a `□ op b = r`; flipped `r = a op □`; balance (op +) `a + b = □ + c`. */
export type Shape = 'missing-b' | 'missing-a' | 'flipped' | 'balance';

/** How a block problem is shown and answered: blocks shown/typed number, blocks shown/tap blocks, number shown/tap blocks. */
export type Form = 'blocks-number' | 'blocks-blocks' | 'number-blocks';

/**
 * A single practice problem. `a` is the top operand in the column layout.
 * For a shape problem, `level` is the arithmetic level its numbers come from
 * and `stage` is its shape stage.
 */
export interface Problem {
  op: Op;
  a: number;
  b: number;
  level: number;
  shape?: Shape;
  stage?: number;
  c?: number;
  /** Block problems only; `stage` is then the block stage. */
  form?: Form;
  /** Three distinct answers (including the result); present exactly for the tap forms. */
  choices?: number[];
}

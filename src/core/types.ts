export type Op = '+' | '-' | '×' | '÷';

/** Where the blank sits. With r = resultOf(p): missing-b `a op □ = r`; missing-a `□ op b = r`; flipped `r = a op □`; balance (op +) `a + b = □ + c`. */
export type Shape = 'missing-b' | 'missing-a' | 'flipped' | 'balance';

/** How a block problem is shown and answered: blocks shown/typed number, blocks shown/tap blocks, number shown/tap blocks. */
export type Form = 'blocks-number' | 'blocks-blocks' | 'number-blocks';

export type SenseKind = 'skip' | 'place';
/** next: blank is the 5th slot; gap: blank is slot 2, 3 or 4; worth: tap the place value; blocks: type the number shown in blocks. */
export type SenseStyle = 'next' | 'gap' | 'worth' | 'blocks';
export type DigitPlace = 'hundreds' | 'tens' | 'ones';

/** A number-sense problem (skip-counting or place value). `row`, `step`, `dir` are for skip; `n` for place; `place` for worth. */
export interface Sense {
  kind: SenseKind;
  style: SenseStyle;
  stage: number;
  answer: number;
  row?: (number | null)[];
  step?: number;
  dir?: 1 | -1;
  n?: number;
  place?: DigitPlace;
}

export type MoneyMode = 'build' | 'count';

/** How many of each coin she has to use (level 4: the purse). */
export type Purse = Record<1 | 5 | 10 | 25, number>;

/** A coin problem. build: make `answer` cents on the table; count: type the total of `pile` (cents per coin). */
export interface Money {
  /** 'dollars' for a Grade 3 dollars problem (its level is the dollars level 1-3); absent for coins. */
  kind?: 'dollars';
  mode: MoneyMode;
  level: 1 | 2 | 3 | 4;
  answer: number;
  pile?: number[];
  /** Level 4 build only: how many of each coin she has to use. */
  purse?: Purse;
}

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
  /** A stacked division shown as the missing factor `b × ▢ = a` instead of the bracket. Display only: the answer is still the quotient. */
  asFactor?: true;
  stage?: number;
  c?: number;
  /** Block problems only; `stage` is then the block stage. */
  form?: Form;
  /** Three distinct answers (including the result); present exactly for the tap forms. */
  choices?: number[];
  /** Number-sense problems only; `op`, `a`, `b`, `level` are placeholders (+, 0, 0, 0) and must not be read. */
  sense?: Sense;
  /** Coin problems only; `op`, `a`, `b`, `level` are placeholders (+, 0, 0, 0) and must not be read. */
  money?: Money;
}

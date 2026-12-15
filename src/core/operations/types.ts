import type { Problem } from '../types';
import type { Rng } from '../rng';

export type Ghost = { column: number; digit: number };

/** Ten-frame cell: 'a' = first group colour (the blocks' orange accent), 'b' = second group colour (the blocks' green accent), dashed outline "to count", crossed-out, blank. */
export type FrameCell = 'a' | 'b' | 'ring' | 'gone' | 'empty';

/** Each inner array is one frame of exactly 10 cells, row-major in 2 rows of 5. */
export interface FrameState { frames: FrameCell[][] }

export interface Step {
  column: number | null;
  text: string;
  scratch: Record<number, string>;
  ghosts: Ghost[];
  picture?: PictureState;
  frame?: FrameState;
  passOnly?: boolean;
  /** A tap-choice value to dim. */
  dim?: number;
  /** Show the answer as solved. */
  solved?: true;
}

export interface RevealState {
  column: number | null;
  text: string;
  scratch: Record<number, string>;
  ghosts: Record<number, number>;
  picture?: PictureState;
  frame?: FrameState;
  dimmed: number[];
  solved: boolean;
}

export interface PicturePart {
  // 'hundreds'/'tens'/'ones' mean place-value blocks (flats/rods/squares)
  // and count is the DIGIT at that place, not the place value — actual
  // block count = count × placeValue(label) (100/10/1). Any other label
  // means count plain unit squares.
  label: string;
  count: number;
  revealed: boolean;
}

export interface PictureState {
  totalGroups: number;     // the N in "N groups of G"
  groupSize: number;       // the G in "N groups of G" (e.g. 24, or 3)
  groupsShown: number;     // fact levels (1–6, 9): equals totalGroups from the first hint (every group is drawn at once — what grows across hints is tally/parts.revealed, not this count). Levels 7–8: 0 or 1 (the one drawn group).
  groupsOutlined: number;  // remaining groups shown as labelled outline circles (0 on the fact levels 1–6 and 9)
  parts: PicturePart[];    // the one drawn group's breakdown, revealed left-to-right as hints progress
  tally: string[];         // running-total lines under the picture, e.g. ["6 tens = 60"]
  highlightGroups?: number; // levels 1–3/6 skip counting: the first n drawn groups are the ones being counted
  highlightPlace?: Place;   // levels 7–8: the place being worked on — that part of the drawn group, and that digit of each outline label
  pile?: PicturePart[];     // division: blocks still to share, drawn above the groups (same label rules as parts)
}

export type Place = 'hundreds' | 'tens' | 'ones';

export interface OpModule {
  matchesLevel(p: Problem): boolean;
  generate(level: number, rng: Rng): Problem;
  targetMs(p: Problem): number;
  maxAnswerLen(p: Problem): number;
  solve(p: Problem): Step[];
}

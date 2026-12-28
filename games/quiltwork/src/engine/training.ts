/**
 * The coached first quilt: a small, hand-made board where the player does each step themselves.
 * Only the glowing piece can be picked up, and it only goes in the glowing spot.
 * Plain data, so tests can prove every step works (tests/training.test.mjs).
 */
import { CELLS, N, type Level } from './quilt.ts';

export type CoachStep = {
  say: string;
  /** 'next' = a Next button; a move = drag that tray piece to that spot; 'finish' = the done card. */
  do: 'next' | 'finish' | { piece: number; r: number; c: number };
};

/** Board picture: '.' empty, digits = fabric, rows top to bottom. Buttons are listed separately. */
const PICTURE = [
  '..3...1.', // row 0
  '..5.....',
  '..2..4..',
  '6.1.....',
  '72436..8', // row 4: full except two cells → one piece stitches it away
  '15..2367', // row 5: full except two cells (one is under column 2)
  '........',
  '....45..',
];
const BUTTONS: [number, number][] = [
  [4, 1], // on row 4
  [1, 2], // on column 2
  [5, 7], // on row 5
];

export function trainingLevel(): Level {
  const cells: number[] = [];
  for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) cells.push(PICTURE[r][c] === '.' ? 0 : Number(PICTURE[r][c]));
  const gems: boolean[] = Array(CELLS).fill(false);
  for (const [r, c] of BUTTONS) gems[r * N + c] = true;
  const answer = [
    { piece: 0, r: 4, c: 5 },
    { piece: 1, r: 4, c: 2 },
    { piece: 2, r: 5, c: 2 },
  ];
  return { id: 'training', num: 0, cells, gems, goal: 'gems', pieces: ['i2', 'j4', 'i2'], fabrics: [5, 1, 3], answer, par: 3, hard: false, seconds: 0, bits: 0, news: null, pins: Array(CELLS).fill(false), ordered: false, boss: false };
}

export const TRAINING: CoachStep[] = [
  { say: 'This is your quilting hoop. You drag fabric pieces from the tray below into it.', do: 'next' },
  { say: 'Fill a whole row and it gets stitched away. Drag the glowing piece into the glowing gap.', do: { piece: 0, r: 4, c: 5 } },
  { say: 'Stitched! The button on that row was collected. Columns work too: drag the tall piece into the glowing column.', do: { piece: 1, r: 4, c: 2 } },
  { say: 'Collect every button to finish a level. One left: fill its row with the last piece.', do: { piece: 2, r: 5, c: 2 } },
  {
    say: 'Quilt done! Pieces can’t be turned, so plan where each one goes. Every new level adds a surprise: scissors, pinned patches, pieces in a fixed order, odd-shaped hoops and a grand quilt every 10th level. Endless deals three pieces at a time.',
    do: 'finish',
  },
];

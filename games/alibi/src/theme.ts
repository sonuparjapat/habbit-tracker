/** Colours and fonts: a case file on a wooden desk (warm paper, dark ink, detective red). */
export const C = {
  bgTop: '#E9E0D1',
  bgBottom: '#F6F1E8',
  ink: '#1F2433',
  soft: '#5A6073',
  card: '#FFFFFF',
  paper: '#FFFDF6',
  line: '#D8CDBB',
  accent: '#B5363A',
  accentDark: '#7C2226',
  gold: '#C98A1B',
  good: '#1E8257',
  bad: '#C0392B',
  yes: '#1E8257',
  no: '#B5363A',
  hint: '#3A6FD8',
};

export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };

/**
 * Desks: the background and the paper the grid is printed on. Earned with stars.
 * Every desk stays light, so the dark ink text is always easy to read.
 */
export const DESKS = [
  { name: 'Case file', stars: 0, top: '#E9E0D1', bottom: '#F6F1E8', paper: '#FFFDF6', line: '#D8CDBB' },
  { name: 'Oak study', stars: 12, top: '#E3CFB2', bottom: '#F4E9D8', paper: '#FFF9EE', line: '#D6BF9C' },
  { name: 'Rainy night', stars: 40, top: '#CFD8E6', bottom: '#EEF2F8', paper: '#FBFCFF', line: '#C5CFDD' },
  { name: 'Green lamp', stars: 90, top: '#D3E2D3', bottom: '#F0F6EE', paper: '#FCFFF9', line: '#C3D6C2' },
  { name: 'Noir', stars: 180, top: '#D5D5DB', bottom: '#F1F1F4', paper: '#FFFFFF', line: '#C9C9D1' },
  { name: 'Royal court', stars: 320, top: '#E6D6EE', bottom: '#F7F0FA', paper: '#FFFCFF', line: '#D9C7E3' },
];

/** Pens: how ✓ and ✕ look in the grid. Earned with stars. */
export const PENS = [
  { name: 'Red & green', stars: 0, yes: '#1E8257', no: '#B5363A', yesMark: '✓', noMark: '✕' },
  { name: 'Fountain pen', stars: 25, yes: '#1F4FA8', no: '#4A5A86', yesMark: '✓', noMark: '✕' },
  { name: 'Gold seal', stars: 65, yes: '#A86F0B', no: '#7C6A4E', yesMark: '★', noMark: '✕' },
  { name: 'Rubber stamp', stars: 130, yes: '#B5363A', no: '#5A6073', yesMark: '●', noMark: '✕' },
  { name: 'Pencil', stars: 230, yes: '#2F3340', no: '#8A8F9C', yesMark: '✓', noMark: '/' },
  { name: 'Neon marker', stars: 400, yes: '#C2187A', no: '#147C8C', yesMark: '◆', noMark: '✕' },
];

/** Everything that opens with stars, in order, for the "next unlock" bar and the solved card. */
export const UNLOCKS = [
  ...DESKS.slice(1).map((d) => ({ kind: 'Desk', name: d.name, stars: d.stars })),
  ...PENS.slice(1).map((p) => ({ kind: 'Pen', name: p.name, stars: p.stars })),
].sort((a, b) => a.stars - b.stars);

/** Colours and fonts: a wooden labyrinth on a cabin table in the woods (birch, walnut, moss green, a glass marble). */
export const C = {
  bgTop: '#E8D9BF',
  bgBottom: '#F6EEDF',
  ink: '#2A2419',
  soft: '#615643',
  card: '#FFFFFF',
  line: '#DCCBAE',
  accent: '#2F7D5B', // moss green
  accentDark: '#1D5640',
  gold: '#B57F12',
  good: '#2F7D5B',
  bad: '#B83A2E',
  frame: '#7A4E2C', // walnut board frame
  frameDark: '#553420',
  floor: '#E9CF9F', // maple floor of the maze
  floorLine: '#DDBF8A',
  wall: '#6B4426',
  hole: '#2A1C12',
  mud: '#8C6A3F',
  glow: '#F2B52E',
  marble: '#5A8FD8',
};

/** Key and door colours (1 = brass, 2 = ruby). */
export const KEY_COLORS = ['#000000', '#D9A21B', '#C2414B'];

export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };

/** Marbles: glass colour, a deeper shade for the bottom, and an optional swirl colour. Earned with stars. */
export const MARBLES = [
  { name: 'Blue glass', stars: 0, color: '#5A8FD8', deep: '#2F5DA8', swirl: null as string | null },
  { name: 'Cat’s eye', stars: 15, color: '#7CC79A', deep: '#3D8A5E', swirl: '#F2D36B' },
  { name: 'Ruby', stars: 40, color: '#E0525E', deep: '#A12A36', swirl: null },
  { name: 'Sunstone', stars: 80, color: '#F2A43C', deep: '#B8661A', swirl: '#FFE3A3' },
  { name: 'Galaxy', stars: 150, color: '#6B4FC8', deep: '#2E1F70', swirl: '#F0C8FF' },
  { name: 'Pearl', stars: 240, color: '#EDE6F2', deep: '#B9AFC6', swirl: '#FFFFFF' },
  { name: 'Lava', stars: 360, color: '#3A2A2A', deep: '#1A1010', swirl: '#FF7A2E' },
  { name: 'Rainbow', stars: 500, color: '#F25F8C', deep: '#5B6CD9', swirl: '#FFE36B' },
];

/** Boards: the frame, floor and wall woods. Earned with stars. Floors stay light so holes and keys stand out. */
export const BOARDS = [
  { name: 'Walnut', stars: 0, frame: '#7A4E2C', frameDark: '#553420', floor: '#E9CF9F', floorLine: '#DDBF8A', wall: '#6B4426' },
  { name: 'Birch', stars: 20, frame: '#C9A877', frameDark: '#9C7D50', floor: '#F4E6C9', floorLine: '#E6D3AE', wall: '#8C6A43' },
  { name: 'Cherry', stars: 60, frame: '#9A4A30', frameDark: '#6A2E1C', floor: '#F0D2B6', floorLine: '#E2BC9B', wall: '#7A3622' },
  { name: 'Mossy oak', stars: 130, frame: '#5E6B3A', frameDark: '#3E4824', floor: '#E4E1BE', floorLine: '#D2CEA3', wall: '#4E5A2E' },
  { name: 'Ebony', stars: 250, frame: '#3A2C28', frameDark: '#1F1714', floor: '#E8DCCB', floorLine: '#D6C7B1', wall: '#2E2320' },
];

/** Everything that opens with stars, in order, for the "next unlock" bar and the win card. */
export const UNLOCKS = [
  ...MARBLES.slice(1).map((m) => ({ kind: 'Marble', name: m.name, stars: m.stars })),
  ...BOARDS.slice(1).map((b) => ({ kind: 'Board', name: b.name, stars: b.stars })),
].sort((a, b) => a.stars - b.stars);

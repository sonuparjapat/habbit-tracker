/** Look of Chor Sipahi: a warm festive mela: saffron paper, maroon ink, gold crown, playing-chit colours. */

export const C = {
  bgTop: '#FFE3B8',
  bgBottom: '#FFF7EA',
  ink: '#3A1810',
  soft: '#6E4A3C',
  card: '#FFFFFF',
  accent: '#B8321E',
  accentDark: '#7F1F10',
  gold: '#F2A900',
  paper: '#FFF3D6',
  paperDark: '#E8C98E',
  good: '#0B7A4B',
  bad: '#C2262E',
};

/** The four chits: colour, symbol and name. */
export const ROLE_LOOK = [
  { name: 'Raja', icon: '👑', bg: '#F2A900', fg: '#3A1810', line: 'The king. Safe and proud.' },
  { name: 'Mantri', icon: '📜', bg: '#6B3FA0', fg: '#FFFFFF', line: 'The minister. Find the Chor!' },
  { name: 'Sipahi', icon: '💂', bg: '#1F6FD1', fg: '#FFFFFF', line: 'The guard. Honest and loyal.' },
  { name: 'Chor', icon: '🕶️', bg: '#2B2430', fg: '#FFFFFF', line: 'The thief. Stay unnoticed!' },
] as const;

export const CONFETTI = ['#F2A900', '#B8321E', '#0B7A4B', '#6B3FA0', '#1F6FD1', '#EC4A74', '#FF8A3D', '#3CC2EE'];

export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };

/**
 * The royal court: chit designs and table cloths the player opens by collecting stars.
 * A chit design is the back of every chit: two colours, a pattern colour and an emblem in the middle.
 */
export type ChitDesign = { name: string; stars: number; top: string; bottom: string; pattern: string; emblem: string };
export const CHIT_DESIGNS: ChitDesign[] = [
  { name: 'Maroon', stars: 0, top: '#A8361F', bottom: '#6E1C0E', pattern: '#F2A900', emblem: '?' },
  { name: 'Royal blue', stars: 40, top: '#2F5FD0', bottom: '#162F7A', pattern: '#FFD45E', emblem: '✦' },
  { name: 'Emerald', stars: 110, top: '#1E9E6A', bottom: '#0B5A3A', pattern: '#FFE27A', emblem: '❀' },
  { name: 'Peacock', stars: 220, top: '#1AA3B8', bottom: '#5B2F9E', pattern: '#9BF0C8', emblem: '✿' },
  { name: 'Gold leaf', stars: 400, top: '#FFD45E', bottom: '#C88A00', pattern: '#7A3E00', emblem: '♛' },
  { name: 'Midnight', stars: 700, top: '#2B2D6E', bottom: '#0D0E2A', pattern: '#C7C9FF', emblem: '☾' },
];

/** Table cloths: the carpet the four players sit around. Kept light so the words stay easy to read. */
export type TableCloth = { name: string; stars: number; inner: string; outer: string; border: string; dots: string };
export const CLOTHS: TableCloth[] = [
  { name: 'Village mat', stars: 0, inner: '#FFF1D2', outer: '#F5D9A6', border: '#C98B3A', dots: '#B8321E' },
  { name: 'Palace carpet', stars: 80, inner: '#FFE1D6', outer: '#F4B8A3', border: '#A8361F', dots: '#F2A900' },
  { name: 'Mela tent', stars: 180, inner: '#FFF4C7', outer: '#FFD98A', border: '#D9721E', dots: '#2E8B57' },
  { name: 'Peacock garden', stars: 330, inner: '#DDF6EE', outer: '#A9E3D2', border: '#1E8F78', dots: '#5B2F9E' },
  { name: 'Moonlit terrace', stars: 550, inner: '#E6E6FF', outer: '#C3C4F2', border: '#4A4CA8', dots: '#F2A900' },
];

/** Everything in the court that opens with stars, cheapest first (for the "next unlock" bars). */
export const UNLOCKS = [...CHIT_DESIGNS.map((d) => ({ name: `${d.name} chits`, stars: d.stars })), ...CLOTHS.map((c) => ({ name: `${c.name}`, stars: c.stars }))]
  .filter((x) => x.stars > 0)
  .sort((a, b) => a.stars - b.stars);

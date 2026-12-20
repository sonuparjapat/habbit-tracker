/** Look of Echo Loop: a deep-night room with glowing plates, doors and see-through ghosts of your past runs. */

export const C = {
  bgTop: '#1A1740',
  bgBottom: '#2D2166',
  ink: '#F1EFFF',
  soft: '#B9B3E6',
  card: '#2A2558',
  cardLight: '#3A3380',
  accent: '#7C5CFF',
  accentDark: '#4B34C9',
  hero: '#4FE3FF',
  gold: '#FFC83D',
  floor: '#332D6E',
  floorAlt: '#38327A',
  wall: '#13112E',
  wallEdge: '#241F55',
  good: '#5CF2A6',
  bad: '#FF6B8A',
};

/** Plate and door colours (each also has a symbol, so colour is never the only clue). */
export const KEYS = [
  { color: '#FFB020', symbol: '●', name: 'amber' },
  { color: '#3DDC84', symbol: '▲', name: 'green' },
  { color: '#FF5C7A', symbol: '■', name: 'red' },
] as const;

/** Each past run (echo) gets its own glow. */
export const GHOSTS = ['#B28CFF', '#FF8AD8', '#7CFFB2', '#FFD36B', '#FF9B7B', '#7CC4FF', '#E0A0FF', '#A0FFE0'];

export const CONFETTI = ['#4FE3FF', '#B28CFF', '#FF8AD8', '#FFC83D', '#7CFFB2', '#FF9B7B', '#7C5CFF', '#FFFFFF'];

export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };

/**
 * The hero lab: looks for your glowing hero, opened by collecting stars.
 * `core` → `deep` is the orb's colour from light to dark; `glow` is the light around it.
 */
export type HeroLook = { name: string; stars: number; core: string; deep: string; glow: string; rainbow?: boolean };
export const HEROES: HeroLook[] = [
  { name: 'Spark', stars: 0, core: '#9AF1FF', deep: '#1FB8D8', glow: '#4FE3FF' },
  { name: 'Mint', stars: 35, core: '#B8FFD9', deep: '#22C47A', glow: '#5CF2A6' },
  { name: 'Ember', stars: 90, core: '#FFD0A8', deep: '#FF6A2E', glow: '#FF8A4D' },
  { name: 'Rose', stars: 170, core: '#FFC4DD', deep: '#E8407E', glow: '#FF6FA8' },
  { name: 'Sun', stars: 280, core: '#FFF2B0', deep: '#F0A800', glow: '#FFC83D' },
  { name: 'Nova', stars: 420, core: '#E4D4FF', deep: '#8A4DFF', glow: '#B28CFF' },
  { name: 'Frost', stars: 600, core: '#FFFFFF', deep: '#8FB8FF', glow: '#CFE2FF' },
  { name: 'Prism', stars: 850, core: '#FFFFFF', deep: '#7C5CFF', glow: '#FF8AD8', rainbow: true },
];
export const RAINBOW = ['#FF6B8A', '#FFB020', '#FFE45E', '#5CF2A6', '#4FE3FF', '#B28CFF'] as const;

/** Room themes: the colours of the sky, the floor and the walls. All dark, so the light words stay easy to read. */
export type LabTheme = { name: string; stars: number; top: string; bottom: string; floor: string; floorAlt: string; wall: string; edge: string; glow: string };
export const LABS: LabTheme[] = [
  { name: 'Night lab', stars: 0, top: C.bgTop, bottom: C.bgBottom, floor: C.floor, floorAlt: C.floorAlt, wall: C.wall, edge: C.wallEdge, glow: C.accent },
  { name: 'Neon city', stars: 60, top: '#0D1838', bottom: '#1A2C66', floor: '#1E3270', floorAlt: '#233A7C', wall: '#08112B', edge: '#16265A', glow: '#3DA9FF' },
  { name: 'Deep sea', stars: 150, top: '#06222F', bottom: '#0D4052', floor: '#11506A', floorAlt: '#155A75', wall: '#041A24', edge: '#0C3445', glow: '#2CE0C8' },
  { name: 'Aurora', stars: 300, top: '#0F2027', bottom: '#203A43', floor: '#244A52', floorAlt: '#2A535C', wall: '#0A171C', edge: '#1A3138', glow: '#7CFFB2' },
  { name: 'Ember forge', stars: 500, top: '#2A1014', bottom: '#4A1C22', floor: '#55252B', floorAlt: '#5E2A31', wall: '#1C0A0D', edge: '#3A161B', glow: '#FF8A4D' },
];

/** Everything in the hero lab that opens with stars, cheapest first (for the "next unlock" bars). */
export const UNLOCKS = [...HEROES.map((h) => ({ name: `${h.name} hero`, stars: h.stars })), ...LABS.map((l) => ({ name: `${l.name} room`, stars: l.stars }))]
  .filter((x) => x.stars > 0)
  .sort((a, b) => a.stars - b.stars);

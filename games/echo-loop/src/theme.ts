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

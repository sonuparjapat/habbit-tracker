/** Look of the game: the 12 sharbat flavours and the stall's colours. */

export type Flavour = { name: string; color: string; light: string; symbol: string };

// Each flavour has a clearly different colour, plus a symbol for colour-blind players (Settings → Show symbols)
export const FLAVOURS: Flavour[] = [
  { name: 'Rose', color: '#EC4A74', light: '#F7889F', symbol: '●' },
  { name: 'Mango', color: '#FFB020', light: '#FFD066', symbol: '▲' },
  { name: 'Mint', color: '#22B892', light: '#6ED9BD', symbol: '■' },
  { name: 'Kala khatta', color: '#7A3E9D', light: '#A675C2', symbol: '◆' },
  { name: 'Lime', color: '#9BCB2D', light: '#C3E46D', symbol: '★' },
  { name: 'Blueberry', color: '#3A63D8', light: '#7593E8', symbol: '✚' },
  { name: 'Orange', color: '#FF7328', light: '#FFA26E', symbol: '♥' },
  { name: 'Watermelon', color: '#D7263D', light: '#E8667A', symbol: '✿' },
  { name: 'Coconut', color: '#EFE2C2', light: '#FFF8E6', symbol: '☾' },
  { name: 'Khus', color: '#0F7A55', light: '#4FA885', symbol: '⬟' },
  { name: 'Sky', color: '#3CC2EE', light: '#86DCF6', symbol: '✦' },
  { name: 'Cocoa', color: '#7A4527', light: '#A8775A', symbol: '◐' },
];

export const C = {
  bgTop: '#FFE9D2',
  bgBottom: '#FFF7EE',
  ink: '#3B2414',
  soft: '#8A6A55',
  card: '#FFFFFF',
  accent: '#E8542F',
  accentDark: '#B93E1E',
  gold: '#FFB020',
  glass: 'rgba(255,255,255,0.55)',
  glassEdge: 'rgba(120,85,60,0.35)',
};

export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };

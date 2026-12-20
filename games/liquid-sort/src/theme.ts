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

/**
 * Stall themes (the background) and glass styles, unlocked by collecting stars.
 * Every theme is light, so the dark text stays easy to read on all of them.
 */
export type StallTheme = { name: string; stars: number; top: string; bottom: string; awning: string; skyline: string; lights: string[] };
export const THEMES: StallTheme[] = [
  { name: 'Sunny bazaar', stars: 0, top: '#FFE3C4', bottom: '#FFF7EE', awning: '#E8542F', skyline: '#C9764A', lights: ['#FFB020', '#E8542F', '#2BB673'] },
  { name: 'Beach shack', stars: 90, top: '#CDEFFB', bottom: '#FFF4DE', awning: '#1E9FD6', skyline: '#E0B77A', lights: ['#FFB020', '#1E9FD6', '#FF7AA8'] },
  { name: 'Mint garden', stars: 240, top: '#D6F5DF', bottom: '#F6FFF4', awning: '#22A06B', skyline: '#5BA35B', lights: ['#FFD23D', '#22A06B', '#FF8A3D'] },
  { name: 'Rose palace', stars: 500, top: '#FFD9E4', bottom: '#FFF5F8', awning: '#C2366B', skyline: '#C98AA0', lights: ['#FFC83D', '#C2366B', '#8A5CFF'] },
  { name: 'Lavender dusk', stars: 900, top: '#E4DBFF', bottom: '#FFF6F0', awning: '#6A4BD6', skyline: '#9A86D6', lights: ['#FFD23D', '#FF7AA8', '#4FC3FF'] },
];

/** Glass styles: `round` = how round the bottom is, `rim` = rim colour, `facets` = cut-crystal lines, straw stripes. */
export type GlassStyle = { name: string; stars: number; round: number; rim: string; base: number; facets: boolean; straw: [string, string] };
export const GLASSES: GlassStyle[] = [
  { name: 'Classic', stars: 0, round: 0.32, rim: 'rgba(255,255,255,0.95)', base: 3, facets: false, straw: ['#E8542F', '#FFFFFF'] },
  { name: 'Jar', stars: 45, round: 0.14, rim: '#C9A15A', base: 5, facets: false, straw: ['#2BB673', '#FFFFFF'] },
  { name: 'Tumbler', stars: 150, round: 0.08, rim: 'rgba(255,255,255,0.95)', base: 9, facets: false, straw: ['#3A63D8', '#FFFFFF'] },
  { name: 'Crystal', stars: 360, round: 0.22, rim: '#BFE9FF', base: 5, facets: true, straw: ['#7A3E9D', '#FFD6F0'] },
  { name: 'Golden', stars: 700, round: 0.4, rim: '#FFC83D', base: 4, facets: false, straw: ['#FFC83D', '#7A4527'] },
];

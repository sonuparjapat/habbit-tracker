/** Colours and fonts: a cosy sewing room (warm linen, walnut wood, bright cotton fabrics). */
export const C = {
  bgTop: '#F3E6D3',
  bgBottom: '#FBF5EC',
  ink: '#2B2233',
  soft: '#62586B',
  card: '#FFFFFF',
  line: '#E2D3BE',
  accent: '#C2475E', // rose thread
  accentDark: '#86283C',
  gold: '#B9821A',
  good: '#2E7D57',
  bad: '#C0392B',
  hoop: '#B8804E', // the wooden hoop
  hoopDark: '#8A5A33',
  cloth: '#F7EEDF', // the empty linen inside the hoop
  clothLine: '#E5D6C0',
  glow: '#F2B52E',
};

/** The 8 fabrics (index 1..8). Each has a main colour, a darker stitch colour and a small print dot colour. */
export const FABRIC: { main: string; stitch: string; dot: string }[] = [
  { main: '#000000', stitch: '#000000', dot: '#000000' }, // 0 unused
  { main: '#E45D6E', stitch: '#A8364A', dot: '#F7B3BC' }, // rose
  { main: '#F2994A', stitch: '#B8651F', dot: '#FBD3AE' }, // marigold
  { main: '#F2C94C', stitch: '#B48B16', dot: '#FCEBB0' }, // mustard
  { main: '#6FBF73', stitch: '#3E8644', dot: '#C3E7C5' }, // sage
  { main: '#3FA7B5', stitch: '#22707A', dot: '#ADE0E6' }, // teal
  { main: '#5B7FD6', stitch: '#334F9C', dot: '#BFCDF2' }, // denim
  { main: '#9B6BCB', stitch: '#673F92', dot: '#D8C3EE' }, // lilac
  { main: '#C98B5B', stitch: '#8D5A33', dot: '#EDCFB5' }, // corduroy
];

export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };

type Fabric = { main: string; stitch: string; dot: string };
/** Mix a colour toward black (t < 0) or white (t > 0). */
function shade(hex: string, t: number) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(t < 0 ? v * (1 + t) : v + (255 - v) * t));
  return `#${ch.map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}
const set8 = (mains: string[]): Fabric[] => [FABRIC[0], ...mains.map((m) => ({ main: m, stitch: shade(m, -0.32), dot: shade(m, 0.6) }))];

/** Fabric sets: the 8 colours of the patches. Earned with stars (Cotton is the classic set above). */
export const FABRIC_SETS: { name: string; stars: number; fabrics: Fabric[] }[] = [
  { name: 'Cotton', stars: 0, fabrics: FABRIC },
  { name: 'Pastel', stars: 30, fabrics: set8(['#F19BA8', '#F7BE8E', '#EFD77A', '#9FD3A2', '#86CDD6', '#9FB4EC', '#C3A6E3', '#D8B394']) },
  { name: 'Autumn', stars: 80, fabrics: set8(['#C2453A', '#D9772B', '#D9A62B', '#7E9A3C', '#3C8A7A', '#4D6C9E', '#8A5A8E', '#9A6A3E']) },
  { name: 'Ocean', stars: 160, fabrics: set8(['#FF7F6E', '#FFB35C', '#F5D76E', '#4FC1A6', '#2BA3C9', '#3D6FCC', '#6A5ACD', '#E6C9A0']) },
  { name: 'Jewel', stars: 280, fabrics: set8(['#D1245A', '#E0601F', '#D9A21B', '#1E9E5A', '#14879A', '#2B4FB8', '#7B2FB0', '#A34E2A']) },
  { name: 'Candy', stars: 450, fabrics: set8(['#FF5C8A', '#FF9E3D', '#FFD23D', '#5BD67A', '#33C9E0', '#5C8CFF', '#B266FF', '#FF7AD9']) },
];

/** Hoops: the wooden frame and the linen inside it. Earned with stars. */
export const HOOPS = [
  { name: 'Walnut', stars: 0, wood: '#B8804E', woodDark: '#8A5A33', cloth: '#F7EEDF', clothLine: '#E5D6C0' },
  { name: 'Birch', stars: 15, wood: '#D9B98A', woodDark: '#A9875A', cloth: '#FBF7EE', clothLine: '#E9DFCB' },
  { name: 'Cherry', stars: 50, wood: '#A4553A', woodDark: '#713522', cloth: '#FBEFE8', clothLine: '#EBD3C6' },
  { name: 'Sage linen', stars: 120, wood: '#9C8A5E', woodDark: '#6E5F3B', cloth: '#EEF3E6', clothLine: '#D6E0CA' },
  { name: 'Ebony', stars: 220, wood: '#4A3A35', woodDark: '#2A1F1B', cloth: '#F4EEE6', clothLine: '#DCD2C4' },
  { name: 'Rose gold', stars: 360, wood: '#D79B86', woodDark: '#A8695A', cloth: '#FFF3F0', clothLine: '#F1D6CE' },
];

/** Everything that opens with stars, in order, for the "next unlock" bar and the win card. */
export const UNLOCKS = [
  ...FABRIC_SETS.slice(1).map((f) => ({ kind: 'Fabrics', name: f.name, stars: f.stars })),
  ...HOOPS.slice(1).map((h) => ({ kind: 'Hoop', name: h.name, stars: h.stars })),
].sort((a, b) => a.stars - b.stars);

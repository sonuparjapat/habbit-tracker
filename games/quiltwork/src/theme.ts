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

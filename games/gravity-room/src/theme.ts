/** Look of Gravity Room: a bright playroom, a wooden room, a glossy blue kancha (glass marble). */

export const C = {
  bgTop: '#CFE9FF',
  bgBottom: '#F3FAFF',
  ink: '#1F2D44',
  soft: '#55657F',
  card: '#FFFFFF',
  accent: '#2F7CF6',
  accentDark: '#1D57C0',
  gold: '#FFB020',
  wood: '#C98B4F',
  woodDark: '#8A5A30',
  woodLight: '#E2AE73',
  floor: '#FFF6E8',
  spike: '#E0304E',
  hole: '#2A1A10',
  crate: '#B7783E',
};

/**
 * The marble jar: kanchas (glass marbles) the player opens by collecting stars.
 * `body` → `deep` is the glass colour from light to dark; `swirl` is the ribbon of colour inside.
 */
export type MarbleLook = { name: string; stars: number; body: string; deep: string; swirl: string; swirl2: string; sparkle?: boolean; rainbow?: boolean };
export const MARBLES: MarbleLook[] = [
  { name: 'Ocean', stars: 0, body: '#4D95FF', deep: '#163E9A', swirl: '#B4D6FF', swirl2: '#2A63D8' },
  { name: 'Jungle', stars: 30, body: '#2CC596', deep: '#0A5A45', swirl: '#B4F2DD', swirl2: '#118565' },
  { name: 'Ember', stars: 80, body: '#FF7A4D', deep: '#8E2410', swirl: '#FFD5C2', swirl2: '#D33E17' },
  { name: 'Grape', stars: 150, body: '#9C5BC4', deep: '#3F1A57', swirl: '#E2C4F5', swirl2: '#6A2E8E' },
  { name: 'Candy', stars: 250, body: '#FF6F96', deep: '#8E1838', swirl: '#FFFFFF', swirl2: '#FFD23D' },
  { name: 'Galaxy', stars: 400, body: '#3B2F8A', deep: '#0E0A2E', swirl: '#8E7CFF', swirl2: '#FF7AD9', sparkle: true },
  { name: 'Golden', stars: 650, body: '#FFC94A', deep: '#A86A00', swirl: '#FFF4C8', swirl2: '#E89A00', sparkle: true },
  { name: 'Rainbow', stars: 1000, body: '#FF5E5E', deep: '#5B3FD8', swirl: '#FFFFFF', swirl2: '#FFE45E', rainbow: true },
];
export const RAINBOW = ['#FF5E5E', '#FFA63D', '#FFE45E', '#4FD27A', '#3DA9FF', '#8E6BFF'] as const;

/**
 * Room styles: what the walls, floor and sky look like. Opened with stars, like marbles.
 * All are light, so the dark words on every screen stay easy to read.
 */
export type RoomStyle = { name: string; stars: number; wall: string; wallLight: string; wallDark: string; floor: string; floorAlt: string; frame: string; sky: [string, string]; skyline: string };
export const ROOMS: RoomStyle[] = [
  { name: 'Playroom', stars: 0, wall: '#C98B4F', wallLight: '#E8B57D', wallDark: '#8A5A30', floor: '#FFF6E8', floorAlt: '#FBEBD3', frame: '#8A5A30', sky: ['#CFE9FF', '#F3FAFF'], skyline: '#4A78B8' },
  { name: 'Ice cave', stars: 60, wall: '#6FBCE0', wallLight: '#CDEFFF', wallDark: '#2F7BA6', floor: '#F4FCFF', floorAlt: '#E3F4FC', frame: '#2F7BA6', sky: ['#D3F0FF', '#F6FCFF'], skyline: '#3D93C2' },
  { name: 'Candy shop', stars: 180, wall: '#F07FAA', wallLight: '#FFC9DD', wallDark: '#B03E6E', floor: '#FFF5F9', floorAlt: '#FFE6F0', frame: '#B03E6E', sky: ['#FFE0EC', '#FFF7FA'], skyline: '#D0609A' },
  { name: 'Temple', stars: 350, wall: '#BFA374', wallLight: '#E8D6AE', wallDark: '#7A6440', floor: '#FCF6E9', floorAlt: '#F3E8CF', frame: '#7A6440', sky: ['#F8E7C6', '#FFF9EE'], skyline: '#A8875A' },
  { name: 'Space station', stars: 600, wall: '#6B7CA3', wallLight: '#B3C1E0', wallDark: '#34405E', floor: '#F1F4FB', floorAlt: '#E2E8F6', frame: '#34405E', sky: ['#D9DEF7', '#F4F6FE'], skyline: '#5B6A9A' },
];

export const CONFETTI = ['#2F7CF6', '#FFB020', '#16A37F', '#E8542F', '#7A3E9D', '#3CC2EE', '#EC4A74', '#9BCB2D'];

export const FONT = { bold: 'Fredoka_700Bold', semi: 'Fredoka_600SemiBold', body: 'Fredoka_500Medium' };

/** Everything in the marble jar that opens with stars, cheapest first (for the "next unlock" bars). */
export const UNLOCKS = [...MARBLES.map((m) => ({ name: `${m.name} marble`, stars: m.stars })), ...ROOMS.map((r) => ({ name: `${r.name} room`, stars: r.stars }))]
  .filter((x) => x.stars > 0)
  .sort((a, b) => a.stars - b.stars);

/** The pictures painted by scripts/make-art.mjs (npm run art). */

/** Every player by the sign the engine uses for them, with their four faces: calm, nervous, smug, innocent. */
export const PLAYER_ART: Record<string, number[]> = {
  '🐻': [require('../assets/players/bear-0.webp'), require('../assets/players/bear-1.webp'), require('../assets/players/bear-2.webp'), require('../assets/players/bear-3.webp')],
  '🐯': [require('../assets/players/tiger-0.webp'), require('../assets/players/tiger-1.webp'), require('../assets/players/tiger-2.webp'), require('../assets/players/tiger-3.webp')],
  '🦊': [require('../assets/players/fox-0.webp'), require('../assets/players/fox-1.webp'), require('../assets/players/fox-2.webp'), require('../assets/players/fox-3.webp')],
  '🐼': [require('../assets/players/panda-0.webp'), require('../assets/players/panda-1.webp'), require('../assets/players/panda-2.webp'), require('../assets/players/panda-3.webp')],
  '🐵': [require('../assets/players/monkey-0.webp'), require('../assets/players/monkey-1.webp'), require('../assets/players/monkey-2.webp'), require('../assets/players/monkey-3.webp')],
  '🦁': [require('../assets/players/lion-0.webp'), require('../assets/players/lion-1.webp'), require('../assets/players/lion-2.webp'), require('../assets/players/lion-3.webp')],
  '🐸': [require('../assets/players/frog-0.webp'), require('../assets/players/frog-1.webp'), require('../assets/players/frog-2.webp'), require('../assets/players/frog-3.webp')],
  '🐰': [require('../assets/players/rabbit-0.webp'), require('../assets/players/rabbit-1.webp'), require('../assets/players/rabbit-2.webp'), require('../assets/players/rabbit-3.webp')],
  '🦉': [require('../assets/players/owl-0.webp'), require('../assets/players/owl-1.webp'), require('../assets/players/owl-2.webp'), require('../assets/players/owl-3.webp')],
  '🐧': [require('../assets/players/penguin-0.webp'), require('../assets/players/penguin-1.webp'), require('../assets/players/penguin-2.webp'), require('../assets/players/penguin-3.webp')],
  '🙂': [require('../assets/players/you-0.webp'), require('../assets/players/you-1.webp'), require('../assets/players/you-2.webp'), require('../assets/players/you-3.webp')],
  '👸': [require('../assets/players/queen-0.webp'), require('../assets/players/queen-1.webp'), require('../assets/players/queen-2.webp'), require('../assets/players/queen-3.webp')],
  '🗿': [require('../assets/players/stone-0.webp'), require('../assets/players/stone-1.webp'), require('../assets/players/stone-2.webp'), require('../assets/players/stone-3.webp')],
  '🦇': [require('../assets/players/bat-0.webp'), require('../assets/players/bat-1.webp'), require('../assets/players/bat-2.webp'), require('../assets/players/bat-3.webp')],
  '🧛': [require('../assets/players/baron-0.webp'), require('../assets/players/baron-1.webp'), require('../assets/players/baron-2.webp'), require('../assets/players/baron-3.webp')],
};
/** The mask that hides a whole face. */
export const MASK_ART: number = require('../assets/players/mask.webp');
/** The four people of a family game. */
export const FAMILY_ART: number[] = [
  require('../assets/players/you-0.webp'),
  require('../assets/players/maa-0.webp'),
  require('../assets/players/dada-0.webp'),
  require('../assets/players/didi-0.webp'),
];
/** The chits face up: Raja, Mantri, Sipahi, Chor. */
export const CHIT_FRONT: number[] = [
  require('../assets/chits/front0.webp'),
  require('../assets/chits/front1.webp'),
  require('../assets/chits/front2.webp'),
  require('../assets/chits/front3.webp'),
];
/** The chits face down, in the order of CHIT_DESIGNS. */
export const CHIT_BACK: number[] = [
  require('../assets/chits/back0.webp'),
  require('../assets/chits/back1.webp'),
  require('../assets/chits/back2.webp'),
  require('../assets/chits/back3.webp'),
  require('../assets/chits/back4.webp'),
  require('../assets/chits/back5.webp'),
];
/** The carpets, in the order of CLOTHS. */
export const CARPET_ART: number[] = [
  require('../assets/carpets/0.webp'),
  require('../assets/carpets/1.webp'),
  require('../assets/carpets/2.webp'),
  require('../assets/carpets/3.webp'),
  require('../assets/carpets/4.webp'),
];
/** Kites for the menu sky. */
export const KITE_ART: number[] = [
  require('../assets/scene/kite0.webp'),
  require('../assets/scene/kite1.webp'),
  require('../assets/scene/kite2.webp'),
];
export const CROWN_ART: number = require('../assets/chits/emblem0.webp');
export const VILLAGE_ART: number = require('../assets/scene/village.webp');
export const GARLAND_ART: number = require('../assets/scene/garland.webp');

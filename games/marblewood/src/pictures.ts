/** The pictures painted by scripts/make-art.mjs (npm run art). Boards are in the order of BOARDS, marbles in the order of MARBLES. */
/** The planks of each board. */
export const FLOOR_ART: number[] = [
  require('../assets/board/floor0.webp'),
  require('../assets/board/floor1.webp'),
  require('../assets/board/floor2.webp'),
  require('../assets/board/floor3.webp'),
  require('../assets/board/floor4.webp'),
];
/** The wood of each board's frame. */
export const FRAME_ART: number[] = [
  require('../assets/board/frame0.webp'),
  require('../assets/board/frame1.webp'),
  require('../assets/board/frame2.webp'),
  require('../assets/board/frame3.webp'),
  require('../assets/board/frame4.webp'),
];
/** The coloured inside of each marble (it turns as the marble rolls). */
export const MARBLE_ART: number[] = [
  require('../assets/marbles/0.webp'),
  require('../assets/marbles/1.webp'),
  require('../assets/marbles/2.webp'),
  require('../assets/marbles/3.webp'),
  require('../assets/marbles/4.webp'),
  require('../assets/marbles/5.webp'),
  require('../assets/marbles/6.webp'),
  require('../assets/marbles/7.webp'),
];
/** Falling leaves on the home screen. */
export const LEAF_ART: number[] = [
  require('../assets/scene/leaf0.webp'),
  require('../assets/scene/leaf1.webp'),
  require('../assets/scene/leaf2.webp'),
];
/** Keys by colour number (1 = brass, 2 = ruby); 0 is never used. */
export const KEY_ART: number[] = [0, require('../assets/things/key1.webp'), require('../assets/things/key2.webp')];
export const GLASS_ART: number = require('../assets/marbles/glass.webp');
export const FOREST_ART: number = require('../assets/scene/forest.webp');
export const THING = {
  hole: require('../assets/things/hole.webp') as number,
  cup: require('../assets/things/cup.webp') as number,
  lid: require('../assets/things/lid.webp') as number,
  gem: require('../assets/things/gem.webp') as number,
  mud: require('../assets/things/mud.webp') as number,
  ice: require('../assets/things/ice.webp') as number,
  boost: require('../assets/things/boost.webp') as number,
  dark: require('../assets/things/dark.webp') as number,
  screw: require('../assets/board/screw.webp') as number,
};

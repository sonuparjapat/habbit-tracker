/** The pictures painted by scripts/make-art.mjs (npm run art). Rooms are in the order of LABS, plates and doors in the order of KEYS. */
export const HERO_ART: number[] = [
  require('../assets/hero/0.webp'),
  require('../assets/hero/1.webp'),
  require('../assets/hero/2.webp'),
  require('../assets/hero/3.webp'),
  require('../assets/hero/4.webp'),
  require('../assets/hero/5.webp'),
  require('../assets/hero/6.webp'),
  require('../assets/hero/7.webp'),
];
export const GHOST_ART: number[] = [
  require('../assets/ghost/0.webp'),
  require('../assets/ghost/1.webp'),
  require('../assets/ghost/2.webp'),
  require('../assets/ghost/3.webp'),
  require('../assets/ghost/4.webp'),
  require('../assets/ghost/5.webp'),
  require('../assets/ghost/6.webp'),
  require('../assets/ghost/7.webp'),
];
/** Three floor panels and two wall blocks for each room theme. */
export const FLOOR_ART: number[][] = [
  [require('../assets/room/floor0-0.webp'), require('../assets/room/floor0-1.webp'), require('../assets/room/floor0-2.webp')],
  [require('../assets/room/floor1-0.webp'), require('../assets/room/floor1-1.webp'), require('../assets/room/floor1-2.webp')],
  [require('../assets/room/floor2-0.webp'), require('../assets/room/floor2-1.webp'), require('../assets/room/floor2-2.webp')],
  [require('../assets/room/floor3-0.webp'), require('../assets/room/floor3-1.webp'), require('../assets/room/floor3-2.webp')],
  [require('../assets/room/floor4-0.webp'), require('../assets/room/floor4-1.webp'), require('../assets/room/floor4-2.webp')],
];
export const WALL_ART: number[][] = [
  [require('../assets/room/wall0-0.webp'), require('../assets/room/wall0-1.webp')],
  [require('../assets/room/wall1-0.webp'), require('../assets/room/wall1-1.webp')],
  [require('../assets/room/wall2-0.webp'), require('../assets/room/wall2-1.webp')],
  [require('../assets/room/wall3-0.webp'), require('../assets/room/wall3-1.webp')],
  [require('../assets/room/wall4-0.webp'), require('../assets/room/wall4-1.webp')],
];
/** [not pressed, pressed] and [shut, open] for each colour. */
export const PLATE_ART: number[][] = [
  [require('../assets/room/plate0-0.webp'), require('../assets/room/plate0-1.webp')],
  [require('../assets/room/plate1-0.webp'), require('../assets/room/plate1-1.webp')],
  [require('../assets/room/plate2-0.webp'), require('../assets/room/plate2-1.webp')],
];
export const DOOR_ART: number[][] = [
  [require('../assets/room/door0-0.webp'), require('../assets/room/door0-1.webp')],
  [require('../assets/room/door1-0.webp'), require('../assets/room/door1-1.webp')],
  [require('../assets/room/door2-0.webp'), require('../assets/room/door2-1.webp')],
];
/** The blinking gate: [open, shut]. */
export const GATE_ART: number[] = [
  require('../assets/room/gate-0.webp'),
  require('../assets/room/gate-1.webp'),
];
export const RUINS_ART: number[] = [
  require('../assets/ruins/0.webp'),
  require('../assets/ruins/1.webp'),
  require('../assets/ruins/2.webp'),
  require('../assets/ruins/3.webp'),
  require('../assets/ruins/4.webp'),
];
export const ROOM = {
  exit: require('../assets/room/exit.webp') as number,
  star: require('../assets/room/star.webp') as number,
  gold: require('../assets/room/swirl-gold.webp') as number,
  warp: require('../assets/room/warp.webp') as number,
  purple: require('../assets/room/swirl-purple.webp') as number,
  arrow: require('../assets/room/arrow.webp') as number,
  crack: require('../assets/room/crack.webp') as number,
  hole: require('../assets/room/hole.webp') as number,
  start: require('../assets/room/start.webp') as number,
};
export const MOON: number = require('../assets/moon.webp');

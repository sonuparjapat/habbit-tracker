/** The pictures painted by scripts/make-art.mjs (npm run art). Rooms are in the order of ROOMS, marbles in the order of MARBLES. */
/** Two wall blocks for each room. */
export const WALL_ART: number[][] = [
  [require('../assets/room/wall0-0.webp'), require('../assets/room/wall0-1.webp')],
  [require('../assets/room/wall1-0.webp'), require('../assets/room/wall1-1.webp')],
  [require('../assets/room/wall2-0.webp'), require('../assets/room/wall2-1.webp')],
  [require('../assets/room/wall3-0.webp'), require('../assets/room/wall3-1.webp')],
  [require('../assets/room/wall4-0.webp'), require('../assets/room/wall4-1.webp')],
];
/** Light and dark floor tile of each room. */
export const FLOOR_ART: number[][] = [
  [require('../assets/room/floor0-0.webp'), require('../assets/room/floor0-1.webp')],
  [require('../assets/room/floor1-0.webp'), require('../assets/room/floor1-1.webp')],
  [require('../assets/room/floor2-0.webp'), require('../assets/room/floor2-1.webp')],
  [require('../assets/room/floor3-0.webp'), require('../assets/room/floor3-1.webp')],
  [require('../assets/room/floor4-0.webp'), require('../assets/room/floor4-1.webp')],
];
/** The rail around the room. */
export const FRAME_ART: number[] = [
  require('../assets/room/frame0.webp'),
  require('../assets/room/frame1.webp'),
  require('../assets/room/frame2.webp'),
  require('../assets/room/frame3.webp'),
  require('../assets/room/frame4.webp'),
];
/** What you see outside each room. */
export const VIEW_ART: number[] = [
  require('../assets/views/0.webp'),
  require('../assets/views/1.webp'),
  require('../assets/views/2.webp'),
  require('../assets/views/3.webp'),
  require('../assets/views/4.webp'),
];
/** The coloured core of each marble (it turns as the marble rolls). */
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
export const GLASS_ART: number = require('../assets/marbles/glass.webp');
export const CLOUD_ART: number = require('../assets/views/cloud.webp');
export const BALLOON_ART: number = require('../assets/views/balloon.webp');
export const THING = {
  mine: require('../assets/room/mine.webp') as number,
  hole: require('../assets/room/hole.webp') as number,
  lid: require('../assets/room/lid.webp') as number,
  gem: require('../assets/room/gem.webp') as number,
  portal: require('../assets/room/portal.webp') as number,
  swirl: require('../assets/room/swirl.webp') as number,
  crumble: require('../assets/room/crumble.webp') as number,
  halo: require('../assets/room/halo.webp') as number,
  crate: require('../assets/room/crate.webp') as number,
};

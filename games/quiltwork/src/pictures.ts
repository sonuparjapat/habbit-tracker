/** The pictures painted by scripts/make-art.mjs (npm run art). Fabrics are in the order of FABRIC_SETS, hoops in the order of HOOPS. */
/** FABRIC_ART[set][fabric]; fabric 0 is never used. */
export const FABRIC_ART: number[][] = [
  [0, require('../assets/fabric/0-1.webp'), require('../assets/fabric/0-2.webp'), require('../assets/fabric/0-3.webp'), require('../assets/fabric/0-4.webp'), require('../assets/fabric/0-5.webp'), require('../assets/fabric/0-6.webp'), require('../assets/fabric/0-7.webp'), require('../assets/fabric/0-8.webp')],
  [0, require('../assets/fabric/1-1.webp'), require('../assets/fabric/1-2.webp'), require('../assets/fabric/1-3.webp'), require('../assets/fabric/1-4.webp'), require('../assets/fabric/1-5.webp'), require('../assets/fabric/1-6.webp'), require('../assets/fabric/1-7.webp'), require('../assets/fabric/1-8.webp')],
  [0, require('../assets/fabric/2-1.webp'), require('../assets/fabric/2-2.webp'), require('../assets/fabric/2-3.webp'), require('../assets/fabric/2-4.webp'), require('../assets/fabric/2-5.webp'), require('../assets/fabric/2-6.webp'), require('../assets/fabric/2-7.webp'), require('../assets/fabric/2-8.webp')],
  [0, require('../assets/fabric/3-1.webp'), require('../assets/fabric/3-2.webp'), require('../assets/fabric/3-3.webp'), require('../assets/fabric/3-4.webp'), require('../assets/fabric/3-5.webp'), require('../assets/fabric/3-6.webp'), require('../assets/fabric/3-7.webp'), require('../assets/fabric/3-8.webp')],
  [0, require('../assets/fabric/4-1.webp'), require('../assets/fabric/4-2.webp'), require('../assets/fabric/4-3.webp'), require('../assets/fabric/4-4.webp'), require('../assets/fabric/4-5.webp'), require('../assets/fabric/4-6.webp'), require('../assets/fabric/4-7.webp'), require('../assets/fabric/4-8.webp')],
  [0, require('../assets/fabric/5-1.webp'), require('../assets/fabric/5-2.webp'), require('../assets/fabric/5-3.webp'), require('../assets/fabric/5-4.webp'), require('../assets/fabric/5-5.webp'), require('../assets/fabric/5-6.webp'), require('../assets/fabric/5-7.webp'), require('../assets/fabric/5-8.webp')],
];
/** The linen of each hoop. */
export const CLOTH_ART: number[] = [
  require('../assets/hoop/cloth0.webp'),
  require('../assets/hoop/cloth1.webp'),
  require('../assets/hoop/cloth2.webp'),
  require('../assets/hoop/cloth3.webp'),
  require('../assets/hoop/cloth4.webp'),
  require('../assets/hoop/cloth5.webp'),
];
/** The wood of each hoop. */
export const WOOD_ART: number[] = [
  require('../assets/hoop/wood0.webp'),
  require('../assets/hoop/wood1.webp'),
  require('../assets/hoop/wood2.webp'),
  require('../assets/hoop/wood3.webp'),
  require('../assets/hoop/wood4.webp'),
  require('../assets/hoop/wood5.webp'),
];
/** Loose buttons that drift over the home screen. */
export const LOOSE_ART: number[] = [
  require('../assets/things/loose0.webp'),
  require('../assets/things/loose1.webp'),
  require('../assets/things/loose2.webp'),
];
export const PIC = {
  hole: require('../assets/hoop/hole.webp') as number,
  screw: require('../assets/hoop/screw.webp') as number,
  button: require('../assets/things/button.webp') as number,
  pin: require('../assets/things/pin.webp') as number,
  scissors: require('../assets/things/scissors.webp') as number,
  shelf: require('../assets/room/shelf.webp') as number,
  flags: require('../assets/room/flags.webp') as number,
};

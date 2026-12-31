/** The pictures painted by scripts/make-art.mjs (npm run art). Glasses are in the order of GLASSES, stalls in the order of THEMES. */
/** What lies in front of the sharbat: walls, base, rim and light. */
export const GLASS_FRONT: number[] = [
  require('../assets/glass/front0.webp'),
  require('../assets/glass/front1.webp'),
  require('../assets/glass/front2.webp'),
  require('../assets/glass/front3.webp'),
  require('../assets/glass/front4.webp'),
];
/** The far side of the empty glass. */
export const GLASS_BACK: number[] = [
  require('../assets/glass/back0.webp'),
  require('../assets/glass/back1.webp'),
  require('../assets/glass/back2.webp'),
  require('../assets/glass/back3.webp'),
  require('../assets/glass/back4.webp'),
];
/** A striped straw for each glass. */
export const STRAW_ART: number[] = [
  require('../assets/glass/straw0.webp'),
  require('../assets/glass/straw1.webp'),
  require('../assets/glass/straw2.webp'),
  require('../assets/glass/straw3.webp'),
  require('../assets/glass/straw4.webp'),
];
/** A padlock in the colour of each flavour. */
export const LOCK_ART: number[] = [
  require('../assets/glass/lock0.webp'),
  require('../assets/glass/lock1.webp'),
  require('../assets/glass/lock2.webp'),
  require('../assets/glass/lock3.webp'),
  require('../assets/glass/lock4.webp'),
  require('../assets/glass/lock5.webp'),
  require('../assets/glass/lock6.webp'),
  require('../assets/glass/lock7.webp'),
  require('../assets/glass/lock8.webp'),
  require('../assets/glass/lock9.webp'),
  require('../assets/glass/lock10.webp'),
  require('../assets/glass/lock11.webp'),
];
/** The street behind each stall. */
export const SCENE_ART: number[] = [
  require('../assets/stall/scene0.webp'),
  require('../assets/stall/scene1.webp'),
  require('../assets/stall/scene2.webp'),
  require('../assets/stall/scene3.webp'),
  require('../assets/stall/scene4.webp'),
];
/** The cloth roof of each stall. */
export const AWNING_ART: number[] = [
  require('../assets/stall/awning0.webp'),
  require('../assets/stall/awning1.webp'),
  require('../assets/stall/awning2.webp'),
  require('../assets/stall/awning3.webp'),
  require('../assets/stall/awning4.webp'),
];
export const PIC = {
  sheen: require('../assets/glass/sheen.webp') as number,
  oval: require('../assets/glass/oval.webp') as number,
  ovallight: require('../assets/glass/ovallight.webp') as number,
  ice: require('../assets/glass/ice.webp') as number,
  lemon: require('../assets/glass/lemon.webp') as number,
  mint: require('../assets/glass/mint.webp') as number,
  chain: require('../assets/glass/chain.webp') as number,
  frost: require('../assets/glass/frost.webp') as number,
  counter: require('../assets/stall/counter.webp') as number,
  sign: require('../assets/stall/sign.webp') as number,
  sun: require('../assets/stall/sun.webp') as number,
  flags: require('../assets/stall/flags.webp') as number,
};

import type { FloorTwist, GuardianKey, RelicKey } from './engine/lexicon';

/** The pictures painted by scripts/make-art.mjs (npm run art). Tiles are in the order of TILE_SETS, rooms in the order of LIBRARIES. */
/** The empty letter block of each tile set. */
export const TILE_ART: number[] = [
  require('../assets/tiles/0.webp'),
  require('../assets/tiles/1.webp'),
  require('../assets/tiles/2.webp'),
  require('../assets/tiles/3.webp'),
  require('../assets/tiles/4.webp'),
  require('../assets/tiles/5.webp'),
];
/** The block for the rare letters J, K, Q, X and Z. */
export const RARE_ART: number[] = [
  require('../assets/tiles/rare0.webp'),
  require('../assets/tiles/rare1.webp'),
  require('../assets/tiles/rare2.webp'),
  require('../assets/tiles/rare3.webp'),
  require('../assets/tiles/rare4.webp'),
  require('../assets/tiles/rare5.webp'),
];
/** The library rooms. */
export const ROOM_ART: number[] = [
  require('../assets/rooms/0.webp'),
  require('../assets/rooms/1.webp'),
  require('../assets/rooms/2.webp'),
  require('../assets/rooms/3.webp'),
  require('../assets/rooms/4.webp'),
];
/** The block of a special tile (a frozen tile keeps its own block, with frost over it). */
export const SPECIAL_ART = {
  gold: require('../assets/tiles/gold.webp') as number,
  bomb: require('../assets/tiles/bomb.webp') as number,
  coin: require('../assets/tiles/coin.webp') as number,
};
export const BADGE_ART = {
  gold: require('../assets/tiles/badge-gold.webp') as number,
  bomb: require('../assets/tiles/badge-bomb.webp') as number,
  ice: require('../assets/tiles/badge-ice.webp') as number,
  coin: require('../assets/tiles/badge-coin.webp') as number,
};
export const FROST_ART: number = require('../assets/tiles/frost.webp');
export const LAMP_ART: number = require('../assets/rooms/lamp.webp');
export const RELIC_ART: Record<RelicKey, number> = {
  vowel_echo: require('../assets/relics/vowel_echo.webp'),
  long_haul: require('../assets/relics/long_haul.webp'),
  short_sweet: require('../assets/relics/short_sweet.webp'),
  double_up: require('../assets/relics/double_up.webp'),
  plural_pal: require('../assets/relics/plural_pal.webp'),
  first_strike: require('../assets/relics/first_strike.webp'),
  spare_swaps: require('../assets/relics/spare_swaps.webp'),
  extra_turn: require('../assets/relics/extra_turn.webp'),
  piggy: require('../assets/relics/piggy.webp'),
  lucky_seven: require('../assets/relics/lucky_seven.webp'),
  rare_gems: require('../assets/relics/rare_gems.webp'),
  bookends: require('../assets/relics/bookends.webp'),
  steady: require('../assets/relics/steady.webp'),
  last_word: require('../assets/relics/last_word.webp'),
  lone_vowel: require('../assets/relics/lone_vowel.webp'),
  quill: require('../assets/relics/quill.webp'),
  deep_pockets: require('../assets/relics/deep_pockets.webp'),
};
export const GUARDIAN_ART: Record<GuardianKey, number> = {
  hush: require('../assets/guardians/hush.webp'),
  long: require('../assets/guardians/long.webp'),
  no_e: require('../assets/guardians/no_e.webp'),
  no_swap: require('../assets/guardians/no_swap.webp'),
  fewer: require('../assets/guardians/fewer.webp'),
  fresh: require('../assets/guardians/fresh.webp'),
};
/** The big picture on the card that explains a new twist. */
export const TWIST_ART: Record<FloorTwist, number> = {
  gold: BADGE_ART.gold,
  bomb: BADGE_ART.bomb,
  ice: BADGE_ART.ice,
  lucky: RELIC_ART.lucky_seven,
  hurry: RELIC_ART.extra_turn,
  jackpot: BADGE_ART.coin,
  boss: GUARDIAN_ART.long,
};

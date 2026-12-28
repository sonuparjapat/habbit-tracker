import { bit, index, isWord } from './dict.ts';

/**
 * Lexicon Run: the rules.
 * A run climbs floors. On each floor you hold a hand of letter tiles and have a few plays to spell
 * words worth enough points to reach the floor's target. Between floors you spend coins on relics
 * that bend the rules. Every third floor has a guardian with a twist.
 * Everything here is plain data, so a run can be saved and resumed exactly (even the random draws).
 */

// ---------- letters ----------
export const VALUE: Record<string, number> = {
  a: 1, b: 3, c: 3, d: 2, e: 1, f: 4, g: 3, h: 3, i: 1, j: 7, k: 5, l: 2, m: 3,
  n: 1, o: 1, p: 3, q: 9, r: 1, s: 1, t: 1, u: 2, v: 5, w: 4, x: 7, y: 4, z: 9,
};
export const VOWELS = new Set(['a', 'e', 'i', 'o', 'u']);
const RARE = new Set(['j', 'k', 'q', 'x', 'z']);
// The bag of 100 tiles each floor starts from: common letters many times, rare ones once
const BAG_COUNTS: Record<string, number> = {
  e: 13, a: 9, i: 8, o: 8, n: 6, r: 6, t: 6, s: 6, l: 4, u: 4, d: 4, g: 3, b: 2, c: 2, m: 2, p: 2, f: 2, h: 2, v: 2, w: 2, y: 2, k: 1, j: 1, x: 1, q: 1, z: 1,
};
export const LENGTH_MULT = [0, 0, 0, 1, 1.5, 2, 2.5, 3, 4, 5, 6];

// ---------- relics ----------
export type RelicKey =
  | 'vowel_echo' | 'rare_gems' | 'long_haul' | 'lucky_seven' | 'short_sweet' | 'double_up' | 'bookends' | 'plural_pal' | 'first_strike'
  | 'last_word' | 'steady' | 'spare_swaps' | 'extra_turn' | 'deep_pockets' | 'piggy' | 'quill' | 'lone_vowel';
export type Relic = { name: string; text: string; icon: string; price: number; unlock: string | null };
export const RELICS: Record<RelicKey, Relic> = {
  vowel_echo: { name: 'Vowel Echo', text: 'Every vowel scores +2', icon: '🔔', price: 5, unlock: null },
  long_haul: { name: 'Long Haul', text: 'Words of 6+ letters score ×1.5', icon: '📜', price: 6, unlock: null },
  short_sweet: { name: 'Short & Sweet', text: '3-letter words score ×3', icon: '🍬', price: 5, unlock: null },
  double_up: { name: 'Double Up', text: 'A double letter (like BOOK) scores ×1.5', icon: '👯', price: 5, unlock: null },
  plural_pal: { name: 'Plural Pal', text: 'Words ending in S get +10', icon: '🐾', price: 4, unlock: null },
  first_strike: { name: 'First Strike', text: 'Your first word on each floor scores ×2', icon: '⚡', price: 6, unlock: null },
  spare_swaps: { name: 'Spare Swaps', text: '+2 swaps on every floor', icon: '🔄', price: 4, unlock: null },
  extra_turn: { name: 'Extra Turn', text: '+1 play on every floor', icon: '⏳', price: 8, unlock: null },
  piggy: { name: 'Piggy Bank', text: '+3 coins after every floor', icon: '🐷', price: 4, unlock: null },
  lucky_seven: { name: 'Lucky Seven', text: 'Words of exactly 7 letters score ×2', icon: '🍀', price: 6, unlock: 'Play a 7-letter word' },
  rare_gems: { name: 'Rare Gems', text: 'J, K, Q, X and Z score triple', icon: '💎', price: 6, unlock: 'Play a word with J, Q, X or Z' },
  bookends: { name: 'Bookends', text: 'Same first and last letter scores ×2', icon: '📚', price: 6, unlock: 'Clear floor 6' },
  steady: { name: 'Steady Hand', text: '+0.5 mult for every word already played on this floor', icon: '🎯', price: 7, unlock: 'Score 300 with one word' },
  last_word: { name: 'Last Word', text: 'Your last play on a floor scores ×2.5', icon: '🎬', price: 7, unlock: 'Clear floor 9' },
  lone_vowel: { name: 'Lone Vowel', text: 'Words with exactly one vowel score ×2', icon: '🦉', price: 6, unlock: 'Play a 6-letter word with one vowel' },
  quill: { name: 'Quill', text: 'A Q tile counts as QU', icon: '✒️', price: 5, unlock: 'Play 150 words in total' },
  deep_pockets: { name: 'Deep Pockets', text: 'Your hand holds 1 more tile', icon: '👜', price: 8, unlock: 'Win a run (clear floor 12)' },
};
export const RELIC_KEYS = Object.keys(RELICS) as RelicKey[];
export const STARTER_RELICS = RELIC_KEYS.filter((k) => RELICS[k].unlock === null);
export const MAX_RELICS = 5;

// ---------- guardians ----------
export type GuardianKey = 'hush' | 'long' | 'no_e' | 'no_swap' | 'fewer' | 'fresh';
export const GUARDIANS: Record<GuardianKey, { name: string; text: string; icon: string }> = {
  hush: { name: 'The Hush', text: 'Vowels score nothing', icon: '🔇' },
  long: { name: 'The Long Shadow', text: 'Words need 5+ letters', icon: '🌒' },
  no_e: { name: 'The E-Eater', text: 'No E tiles on this floor', icon: '🐛' },
  no_swap: { name: 'The Locksmith', text: 'No swaps on this floor', icon: '🔒' },
  fewer: { name: 'The Hourglass', text: 'One play fewer', icon: '⌛' },
  fresh: { name: 'The Collector', text: 'Each word must start with a new letter', icon: '🗝️' },
};
const GUARDIAN_KEYS = Object.keys(GUARDIANS) as GuardianKey[];

// ---------- floor twists: something new on every floor ----------
/**
 * gold: a gold tile doubles its word. bomb: a lit tile, play it in a word for ×2 before its fuse runs out,
 * or it goes BOOM and blows away points. ice: frozen tiles can't be used until your next word thaws them.
 * lucky: the lucky letter of the floor scores double. hurry: a clock on every word (time up = a lost play).
 * jackpot: coin tiles, a bigger target and 50% more coins. boss: two guardians at once.
 */
export type FloorTwist = 'gold' | 'bomb' | 'ice' | 'lucky' | 'hurry' | 'jackpot' | 'boss';
export const TWISTS: Record<FloorTwist, { name: string; icon: string; text: string }> = {
  gold: { name: 'Gold tile', icon: '⭐', text: 'A gold tile is in your hand. Any word that uses it scores ×2!' },
  bomb: { name: 'Bomb tile', icon: '💣', text: 'A bomb with a fuse! Use it in a word for ×2 before the fuse hits 0, or BOOM: it blows away some of your points. Bombs can’t be swapped.' },
  ice: { name: 'Frozen tiles', icon: '🧊', text: 'Two tiles are frozen solid. You can’t use or swap them until your next word thaws them.' },
  lucky: { name: 'Lucky letter', icon: '🍀', text: 'One letter is lucky on this floor: every lucky tile scores double.' },
  hurry: { name: 'Hurry', icon: '⏱️', text: 'A clock on every word! If it runs out, you lose that play. Think fast!' },
  jackpot: { name: 'Jackpot', icon: '🪙', text: 'A bigger target, but coin tiles pay +3 coins each, and clearing pays 50% more!' },
  boss: { name: 'Boss floor', icon: '👑', text: 'TWO guardians at once, and a bomb on top. Beat this and the run is yours!' },
};
const EARLY_FLOORS: Record<number, FloorTwist[]> = { 2: ['gold'], 4: ['bomb'], 5: ['ice'], 6: ['gold'], 7: ['lucky'], 8: ['hurry'], 9: ['bomb'], 10: ['jackpot'], 11: ['ice', 'bomb'], 12: ['boss', 'bomb'] };
const LATER_FLOORS: FloorTwist[][] = [['gold'], ['bomb'], ['ice'], ['lucky'], ['hurry'], ['jackpot'], ['bomb', 'ice'], ['hurry', 'gold'], ['lucky', 'bomb']];
const mix = (n: number) => (Math.imul(n ^ 0x5bd1e995, 0x27d4eb2d) >>> 0) % 4096;
/** The twists of a floor: the same every run up to floor 12, so they can be learned; after that a mix, and a boss every 12th. */
export function floorTwists(run: { seed: number }, floor: number): FloorTwist[] {
  if (floor <= 12) return EARLY_FLOORS[floor] ?? [];
  if (floor % 12 === 0) return ['boss', 'bomb', 'ice'];
  return LATER_FLOORS[mix(run.seed ^ (floor * 7919)) % LATER_FLOORS.length];
}
export const HURRY_SECONDS = 35;
export const FUSE = 3; // a bomb goes off after this many words that don't use it
/** The lucky letter of a floor with the lucky twist (always a common one, so it shows up). */
export const luckyOf = (run: { seed: number }, floor: number) => (floorTwists(run, floor).includes('lucky') ? 'ersatnlodi'[mix(run.seed + floor * 31) % 10] : null);

export const FLOORS_PER_RUN = 12;
/** Points needed on a floor: it grows about 45% a floor, a bit more on guardian floors. */
export function targetFor(floor: number) {
  const t = 32 * Math.pow(1.28, floor - 1) * (floor % 3 === 0 ? 1.1 : 1);
  return t < 100 ? Math.round(t / 5) * 5 : Math.round(t / 10) * 10;
}

// ---------- random numbers that can be saved ----------
export function nextRand(run: { rs: number }) {
  run.rs = (run.rs + 0x6d2b79f5) | 0;
  let t = run.rs;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export function dailySeed(dateKey: string) {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) h = Math.imul(h ^ dateKey.charCodeAt(i), 16777619);
  return h >>> 0;
}

// ---------- a run ----------
export type TileFx = 'gold' | 'bomb' | 'ice' | 'coin';
/** fx: a special tile; n: the bomb's fuse, or the plays left until ice thaws. */
export type Tile = { id: number; ch: string; fx?: TileFx; n?: number };
export type Perks = { headStart: number; spare: number; sharpEye: number; hints: number };
export type Offer = { kind: 'relic'; relic: RelicKey; price: number } | { kind: 'boost'; letter: string; amount: number; price: number };
export type Played = { word: string; points: number };
export type Stats = { words: number; bestWord: string; bestPoints: number; longest: string; floorsCleared: number; total: number; rare: boolean; sevens: number; loneSix: boolean };
export type Run = {
  seed: number;
  rs: number; // random state
  daily: boolean;
  floor: number;
  coins: number;
  relics: RelicKey[];
  boosts: Record<string, number>; // extra points per letter, bought in the shop
  guardians: GuardianKey[]; // the order guardians appear in this run
  bag: string[];
  hand: Tile[];
  nextId: number;
  score: number;
  playsLeft: number;
  swapsLeft: number;
  played: Played[];
  usedFirst: string[]; // first letters used on this floor (for The Collector)
  phase: 'play' | 'shop' | 'lost' | 'won';
  offers: Offer[];
  rerollCost: number;
  hintsLeft: number;
  unlocked: RelicKey[];
  sharpEye: boolean;
  spare: number;
  stats: Stats;
};

export const guardianOf = (run: Run, floor = run.floor): GuardianKey | null => (floor % 3 === 0 ? run.guardians[(floor / 3 - 1) % run.guardians.length] : null);
export const twistsOf = (run: Run, floor = run.floor) => floorTwists(run, floor);
const tw = (run: Run, t: FloorTwist) => floorTwists(run, run.floor).includes(t);
/** The second guardian of a boss floor. */
export const bossGuardianOf = (run: Run, floor = run.floor): GuardianKey | null => {
  const g = guardianOf(run, floor);
  if (!g || !floorTwists(run, floor).includes('boss')) return null;
  const i = run.guardians.indexOf(g);
  return run.guardians[(i + 1) % run.guardians.length];
};
/** Is this guardian's rule on, on the current floor (alone or as one of the boss's two)? */
export const gIs = (run: Run, key: GuardianKey) => guardianOf(run) === key || bossGuardianOf(run) === key;
export const has = (run: Run, r: RelicKey) => run.relics.includes(r);
export const handSize = (run: Run) => 8 + (has(run, 'deep_pockets') ? 1 : 0);
export const playsFor = (run: Run) => 4 + (has(run, 'extra_turn') ? 1 : 0) - (gIs(run, 'fewer') ? 1 : 0);
export const swapsFor = (run: Run) => (gIs(run, 'no_swap') ? 0 : 3 + run.spare + (has(run, 'spare_swaps') ? 2 : 0));
/** Points needed on a floor of this run (the twists move it a little). */
export const targetAt = (run: Run, floor: number) => {
  const t = targetFor(floor);
  const fx = floorTwists(run, floor);
  // a bigger target where the floor hands out extra points; a smaller one on the boss floor (its two guardians are hard enough)
  const k = fx.includes('boss') ? 0.85 : fx.includes('jackpot') ? 1.25 : fx.includes('gold') || fx.includes('bomb') ? 1.15 : 1;
  return k === 1 ? t : Math.round((t * k) / 5) * 5;
};
export const target = (run: Run) => targetAt(run, run.floor);

export function createRun(opts: { seed: number; daily?: boolean; perks?: Perks; unlocked?: RelicKey[] }): Run {
  const perks = opts.perks ?? { headStart: 0, spare: 0, sharpEye: 0, hints: 0 };
  const run: Run = {
    seed: opts.seed,
    rs: opts.seed | 0,
    daily: !!opts.daily,
    floor: 1,
    coins: 2 + perks.headStart * 3,
    relics: [],
    boosts: {},
    guardians: [],
    bag: [],
    hand: [],
    nextId: 1,
    score: 0,
    playsLeft: 0,
    swapsLeft: 0,
    played: [],
    usedFirst: [],
    phase: 'play',
    offers: [],
    rerollCost: 2,
    hintsLeft: 2 + perks.hints,
    // the daily run is the same for everyone, so it uses only the starter relics and no perks
    unlocked: opts.daily ? [...STARTER_RELICS] : [...(opts.unlocked ?? STARTER_RELICS)],
    sharpEye: !opts.daily && perks.sharpEye > 0,
    spare: opts.daily ? 0 : perks.spare,
    stats: { words: 0, bestWord: '', bestPoints: 0, longest: '', floorsCleared: 0, total: 0, rare: false, sevens: 0, loneSix: false },
  };
  if (opts.daily) run.coins = 2;
  run.guardians = shuffle(run, [...GUARDIAN_KEYS]);
  startFloor(run);
  return run;
}

function shuffle<T>(run: Run, a: T[]) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand(run) * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** A fresh bag and a fresh hand for the current floor. */
export function startFloor(run: Run) {
  const bag: string[] = [];
  for (const [ch, n] of Object.entries(BAG_COUNTS)) if (!(gIs(run, 'no_e') && ch === 'e')) for (let i = 0; i < n; i++) bag.push(ch);
  run.bag = shuffle(run, bag);
  run.hand = [];
  run.score = 0;
  run.played = [];
  run.usedFirst = [];
  run.playsLeft = playsFor(run);
  run.swapsLeft = swapsFor(run);
  run.phase = 'play';
  refill(run);
  // the floor's special tiles go straight into the hand
  const free = () => {
    const plain = run.hand.filter((t) => !t.fx);
    return plain[Math.floor(nextRand(run) * plain.length)];
  };
  const mark = (fx: TileFx, n?: number) => {
    const t = free();
    if (!t) return;
    t.fx = fx;
    if (n !== undefined) t.n = n;
  };
  if (tw(run, 'gold')) mark('gold');
  if (tw(run, 'bomb')) mark('bomb', FUSE);
  if (tw(run, 'ice')) for (let k = 0; k < 2; k++) mark('ice', 1);
  if (tw(run, 'jackpot')) for (let k = 0; k < 2; k++) mark('coin');
}

function refill(run: Run) {
  while (run.hand.length < handSize(run) && run.bag.length > 0) run.hand.push({ id: run.nextId++, ch: run.bag.pop()! });
}

// ---------- words and points ----------
/** The word the chosen tiles spell (with Quill, a Q tile reads as QU). */
export const spell = (run: Run, tiles: Tile[]) => tiles.map((t) => (t.ch === 'q' && has(run, 'quill') ? 'qu' : t.ch)).join('');

export type Check = { ok: true; word: string } | { ok: false; word: string; why: string };
export function check(run: Run, tiles: Tile[]): Check {
  const word = spell(run, tiles);
  if (tiles.some((t) => t.fx === 'ice')) return { ok: false, word, why: 'A frozen tile 🧊 thaws after your next word' };
  if (word.length < 3) return { ok: false, word, why: 'Use at least 3 letters' };
  if (gIs(run, 'long') && word.length < 5) return { ok: false, word, why: 'The Long Shadow wants 5+ letters' };
  if (gIs(run, 'fresh') && run.usedFirst.includes(word[0])) return { ok: false, word, why: `You already started a word with ${word[0].toUpperCase()}` };
  if (!isWord(word)) return { ok: false, word, why: 'Not in the word list' };
  return { ok: true, word };
}

export type Score = { base: number; mult: number; bonus: number; points: number; notes: string[] };
/** Points for a word made from these tiles, as things stand right now (relics, guardian, floor). */
export function scoreOf(run: Run, tiles: Tile[], word = spell(run, tiles), playIndex = run.played.length, lastPlay = run.playsLeft === 1): Score {
  const notes: string[] = [];
  const lucky = luckyOf(run, run.floor);
  let base = 0;
  for (const t of tiles) {
    let v = VALUE[t.ch] + (run.boosts[t.ch] ?? 0);
    if (VOWELS.has(t.ch) && has(run, 'vowel_echo')) v += 2;
    if (RARE.has(t.ch) && has(run, 'rare_gems')) v *= 3;
    if (t.ch === lucky) v *= 2;
    if (VOWELS.has(t.ch) && gIs(run, 'hush')) v = 0;
    base += v;
  }
  if (lucky && tiles.some((t) => t.ch === lucky)) notes.push(`Lucky ${lucky.toUpperCase()} ×2`);
  const len = Math.min(10, word.length);
  let mult = LENGTH_MULT[len] ?? 6;
  let bonus = 0;
  const vowelsIn = [...word].filter((c) => VOWELS.has(c)).length;
  const apply = (r: RelicKey, ok: boolean, m: number) => {
    if (has(run, r) && ok) {
      mult *= m;
      notes.push(`${RELICS[r].name} ×${m}`);
    }
  };
  apply('long_haul', len >= 6, 1.5);
  apply('lucky_seven', len === 7, 2);
  apply('short_sweet', len === 3, 3);
  apply('double_up', /(.)\1/.test(word), 1.5);
  apply('bookends', word[0] === word[word.length - 1], 2);
  apply('lone_vowel', vowelsIn === 1, 2);
  apply('first_strike', playIndex === 0, 2);
  apply('last_word', lastPlay, 2.5);
  // special tiles
  if (tiles.some((t) => t.fx === 'gold')) {
    mult *= 2;
    notes.push('Gold ×2');
  }
  if (tiles.some((t) => t.fx === 'bomb')) {
    mult *= 2;
    notes.push('Bomb defused ×2');
  }
  const coinTiles = tiles.filter((t) => t.fx === 'coin').length;
  if (coinTiles) notes.push(`+${coinTiles * 3} coins`);
  if (has(run, 'steady') && playIndex > 0) {
    mult += 0.5 * playIndex;
    notes.push(`Steady Hand +${0.5 * playIndex}`);
  }
  if (has(run, 'plural_pal') && word.endsWith('s')) {
    bonus += 10;
    notes.push('Plural Pal +10');
  }
  mult = Math.round(mult * 100) / 100;
  return { base, mult, bonus, points: Math.round(base * mult) + bonus, notes };
}

export type PlayResult = { ok: true; word: string; points: number; score: Score; cleared: boolean; lost: boolean; boom: number; thawed: boolean; coinsGot: number } | { ok: false; why: string };
/** Play the tiles (in this order). Returns what happened. */
export function play(run: Run, ids: number[]): PlayResult {
  if (run.phase !== 'play' || run.playsLeft <= 0) return { ok: false, why: 'No plays left' };
  const tiles = ids.map((id) => run.hand.find((t) => t.id === id)).filter((t): t is Tile => !!t);
  if (tiles.length !== ids.length || new Set(ids).size !== ids.length) return { ok: false, why: 'Pick tiles from your hand' };
  const c = check(run, tiles);
  if (!c.ok) return { ok: false, why: c.why };
  const sc = scoreOf(run, tiles, c.word);
  run.score += sc.points;
  run.playsLeft--;
  run.played.push({ word: c.word, points: sc.points });
  run.usedFirst.push(c.word[0]);
  const coinsGot = tiles.filter((t) => t.fx === 'coin').length * 3;
  run.coins += coinsGot;
  run.hand = run.hand.filter((t) => !ids.includes(t.id));
  refill(run);
  // records for missions and unlocks
  const s = run.stats;
  s.words++;
  s.total += sc.points;
  if (sc.points > s.bestPoints) {
    s.bestPoints = sc.points;
    s.bestWord = c.word;
  }
  if (c.word.length > s.longest.length) s.longest = c.word;
  if (/[jqxz]/.test(c.word)) s.rare = true;
  if (c.word.length === 7) s.sevens++;
  if (c.word.length >= 6 && [...c.word].filter((ch) => VOWELS.has(ch)).length === 1) s.loneSix = true;
  let cleared = false;
  let lost = false;
  // fuses burn and ice melts, unless that word already cleared the floor
  const t = run.score >= target(run) ? { boom: 0, thawed: false } : tick(run);
  if (run.score >= target(run)) {
    cleared = true;
    s.floorsCleared = run.floor;
    run.coins += coinsFor(run);
    run.phase = run.floor === FLOORS_PER_RUN ? 'won' : 'shop'; // floor 12: the run is won (you may keep climbing)
    makeOffers(run);
  } else if (run.playsLeft === 0) {
    lost = true;
    run.phase = 'lost';
  }
  return { ok: true, word: c.word, points: sc.points, score: sc, cleared, lost, ...t, coinsGot };
}

/** After every word (or a play lost to the clock): bomb fuses burn down, frozen tiles melt. Returns the points a bomb blew away. */
function tick(run: Run) {
  let boom = 0;
  let thawed = false;
  for (const t of run.hand) {
    if (t.fx === 'ice') {
      t.n = (t.n ?? 1) - 1;
      if (t.n <= 0) {
        delete t.fx;
        delete t.n;
        thawed = true;
      }
    } else if (t.fx === 'bomb') {
      t.n = (t.n ?? FUSE) - 1;
      if (t.n <= 0) {
        delete t.fx;
        delete t.n;
        boom = Math.min(run.score, Math.round(target(run) * 0.15));
        run.score -= boom;
      }
    }
  }
  return { boom, thawed };
}

/** Hurry floors: the clock ran out on this word, so the play is lost. */
export function timeUp(run: Run): { boom: number; lost: boolean } {
  if (run.phase !== 'play' || run.playsLeft <= 0) return { boom: 0, lost: false };
  run.playsLeft--;
  const t = tick(run);
  if (run.playsLeft === 0) run.phase = 'lost';
  return { boom: t.boom, lost: run.phase === 'lost' };
}
/** Bombs and frozen tiles can't be swapped. */
export const canSwap = (t: Tile) => t.fx !== 'bomb' && t.fx !== 'ice';

/** Coins for clearing the floor: a base, +1 for every play you didn't need, more after a guardian. */
export const coinsFor = (run: Run) => Math.round((4 + run.playsLeft + (guardianOf(run) ? 3 : 0) + (has(run, 'piggy') ? 3 : 0)) * (tw(run, 'jackpot') ? 1.5 : 1));

/** Put some tiles back in the bag and draw new ones (uses one swap). */
export function swap(run: Run, ids: number[]) {
  if (run.phase !== 'play' || run.swapsLeft <= 0 || ids.length === 0) return false;
  const out = run.hand.filter((t) => ids.includes(t.id) && canSwap(t));
  if (out.length === 0) return false;
  ids = out.map((t) => t.id);
  run.hand = run.hand.filter((t) => !ids.includes(t.id));
  refill(run);
  run.bag.unshift(...out.map((t) => t.ch)); // they go to the bottom, so you don't draw them straight back
  run.swapsLeft--;
  return true;
}

// ---------- the shop between floors ----------
export function makeOffers(run: Run) {
  const pool = shuffle(
    run,
    run.unlocked.filter((r) => !run.relics.includes(r)),
  );
  const n = run.sharpEye ? 4 : 3;
  const offers: Offer[] = pool.slice(0, n).map((r) => ({ kind: 'relic', relic: r, price: RELICS[r].price + Math.floor(run.floor / 4) }));
  // two letter boosts: one vowel, one consonant
  const vowels = ['a', 'e', 'i', 'o', 'u'];
  const cons = ['r', 's', 't', 'n', 'l', 'd', 'g', 'c', 'm', 'p', 'b', 'h'];
  offers.push({ kind: 'boost', letter: vowels[Math.floor(nextRand(run) * vowels.length)], amount: 2, price: 3 });
  offers.push({ kind: 'boost', letter: cons[Math.floor(nextRand(run) * cons.length)], amount: 3, price: 3 });
  run.offers = offers;
}

export function buy(run: Run, i: number): string | null {
  const o = run.offers[i];
  if (!o || run.phase !== 'shop') return 'Nothing there';
  if (run.coins < o.price) return 'Not enough coins';
  if (o.kind === 'relic') {
    if (run.relics.length >= MAX_RELICS) return `You can hold ${MAX_RELICS} relics. Sell one first`;
    run.relics.push(o.relic);
  } else run.boosts[o.letter] = (run.boosts[o.letter] ?? 0) + o.amount;
  run.coins -= o.price;
  run.offers.splice(i, 1);
  return null;
}

/** Selling a relic gives back half its price, so a full bag can still change. */
export function sell(run: Run, r: RelicKey) {
  if (!run.relics.includes(r)) return;
  run.relics = run.relics.filter((x) => x !== r);
  run.coins += Math.floor(RELICS[r].price / 2);
}

export function reroll(run: Run) {
  if (run.phase !== 'shop' || run.coins < run.rerollCost) return false;
  run.coins -= run.rerollCost;
  run.rerollCost++;
  makeOffers(run);
  return true;
}

/** After winning floor 12, carry on: the shop opens and the floors keep getting harder. */
export function keepClimbing(run: Run) {
  if (run.phase === 'won') run.phase = 'shop';
}

/** Leave the shop and climb to the next floor. After floor 12, "keep climbing" continues in the same way. */
export function nextFloor(run: Run) {
  if (run.phase !== 'shop') return;
  run.floor++;
  run.rerollCost = 2;
  run.offers = [];
  startFloor(run);
}

// ---------- the best word (hints, and the test bots) ----------
export type Best = { ids: number[]; word: string; points: number } | null;
/** Finds the highest-scoring word the hand can make right now. */
export function bestWord(run: Run, filter?: (word: string) => boolean): Best {
  const { words, masks } = index();
  const quill = has(run, 'quill');
  const counts = new Array(26).fill(0);
  let handMask = 0;
  const hand = run.hand.filter((t) => t.fx !== 'ice'); // frozen tiles can't be used
  for (const t of hand) {
    counts[t.ch.charCodeAt(0) - 97]++;
    handMask |= bit(t.ch);
    if (quill && t.ch === 'q') handMask |= bit('u'); // a Q tile brings its own U
  }
  const long = gIs(run, 'long');
  const fresh = gIs(run, 'fresh');
  let best: Best = null;
  const need = new Array(26);
  for (let i = 0; i < words.length; i++) {
    if ((masks[i] & ~handMask) !== 0) continue;
    const w = words[i];
    if (w.length > (quill ? handSize(run) * 2 : handSize(run))) continue;
    if (long && w.length < 5) continue;
    if (fresh && run.usedFirst.includes(w[0])) continue;
    if (filter && !filter(w)) continue;
    // spell it with tiles: with Quill, every "qu" uses one Q tile; a Q without U is impossible
    const letters = quill ? w.replace(/qu/g, 'Q') : w;
    if (quill && letters.includes('q')) continue;
    need.fill(0);
    let ok = true;
    for (let j = 0; j < letters.length && ok; j++) {
      const k = letters[j] === 'Q' ? 16 : letters.charCodeAt(j) - 97;
      if (++need[k] > counts[k]) ok = false;
    }
    if (!ok) continue;
    const used: Tile[] = [];
    // special tiles first (a gold or bomb tile in the word is worth more)
    const left = [...hand].sort((a, b) => (b.fx ? 1 : 0) - (a.fx ? 1 : 0));
    for (const ch of letters) {
      const c = ch === 'Q' ? 'q' : ch;
      const idx = left.findIndex((t) => t.ch === c);
      used.push(left[idx]);
      left.splice(idx, 1);
    }
    const pts = scoreOf(run, used, w).points;
    if (!best || pts > best.points) best = { ids: used.map((t) => t.id), word: w, points: pts };
  }
  return best;
}

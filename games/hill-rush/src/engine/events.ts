/**
 * Road events: a surprise about every 100 metres. Plain data, no graphics, so tests can read it.
 * The first events of a drive are ones the player has never met, so every early drive brings something new.
 */
export type EventKey = 'gold' | 'chase' | 'moon' | 'night' | 'wind' | 'quake' | 'turbo' | 'frenzy' | 'rival';
export const EVENTS: Record<EventKey, { name: string; icon: string; text: string }> = {
  gold: { name: 'Coin rain', icon: '💰', text: 'Coins everywhere! Grab them all' },
  chase: { name: 'Boulder!', icon: '🏃', text: 'It is right behind you. GO GO GO!' },
  moon: { name: 'Moon gravity', icon: '🌙', text: 'You weigh almost nothing. Fly!' },
  night: { name: 'Blackout', icon: '🌑', text: 'Only your headlights work' },
  wind: { name: 'Storm', icon: '🌪️', text: 'The wind pushes back, then throws you forward' },
  quake: { name: 'Earthquake', icon: '💢', text: 'The ground kicks. Hold on!' },
  turbo: { name: 'Turbo', icon: '🚀', text: 'Double power and free fuel!' },
  frenzy: { name: 'Flip frenzy', icon: '🤸', text: 'Every flip and big jump pays 3 times more' },
  rival: { name: 'Rival race', icon: '👑', text: 'Beat the monster truck to the flag: +100!' },
};
/** One colour per event, for its gate, its banner and its badge. */
export const EVENT_COLOR: Record<EventKey, string> = { gold: '#FFC83D', chase: '#FF6B4A', moon: '#B79CFF', night: '#7F8CFF', wind: '#7FE3FF', quake: '#FF9F45', turbo: '#FF4F7B', frenzy: '#5CF2A6', rival: '#FFD23D' };
/** What rolls after you is different in every place. */
export const CHASER: Record<string, { name: string; hex: string; spot: string }> = {
  hills: { name: 'Boulder!', hex: '#8B8F9C', spot: '#5F6370' },
  jungle: { name: 'Giant coconut!', hex: '#8A5A2B', spot: '#5A3515' },
  desert: { name: 'Sand ball!', hex: '#D9A24E', spot: '#A8732B' },
  snow: { name: 'Giant snowball!', hex: '#F4F9FF', spot: '#B9CDEB' },
  mars: { name: 'Red rock!', hex: '#C2563A', spot: '#7D2E1C' },
  volcano: { name: 'Lava ball!', hex: '#FF6A1F', spot: '#FFD23D' },
  moon: { name: 'Moon rock!', hex: '#CFCBE6', spot: '#8A84AE' },
  comet: { name: 'Falling comet!', hex: '#7DF9FF', spot: '#FFFFFF' },
};
export const eventName = (key: EventKey, stage: string) => (key === 'chase' ? CHASER[stage]?.name ?? EVENTS.chase.name : EVENTS[key].name);
export const COMMON: EventKey[] = ['turbo', 'chase', 'gold', 'moon', 'night', 'frenzy', 'quake', 'wind'];

export const EVENT_FROM = 75; // metres to the first event
export const EVENT_LEN = 70;
export const EVENT_GAP = 35;
const EVERY = EVENT_LEN + EVENT_GAP;
/** Every tenth event is a rival race (the first at about 1000 m, then one a kilometre or so). */
export const RIVAL_EVERY = 10;

/** The order of events for a drive: never-met ones first, the rest shuffled by the seed. */
export function eventOrder(seed: number, seen: readonly string[]): EventKey[] {
  let s = seed >>> 0 || 1;
  const rnd = () => {
    s = (Math.imul(s ^ (s >>> 15), 0x2c1b3c6d) + 0x9e3779b9) >>> 0;
    return s / 4294967296;
  };
  const mixed = [...COMMON];
  for (let i = mixed.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [mixed[i], mixed[j]] = [mixed[j], mixed[i]];
  }
  const isNew = COMMON.filter((k) => !seen.includes(k));
  return [...isNew, ...mixed.filter((k) => !isNew.includes(k))];
}

export type Zone = { i: number; key: EventKey; from: number; to: number };
/** Zone number i (0 = the first), in metres from the start line. */
export function zoneNo(order: readonly EventKey[], i: number): Zone {
  const from = EVENT_FROM + i * EVERY;
  if ((i + 1) % RIVAL_EVERY === 0) return { i, key: 'rival', from, to: from + EVENT_LEN };
  const n = i - Math.floor(i / RIVAL_EVERY); // rival zones don't use up a place in the order
  return { i, key: order[n % order.length], from, to: from + EVENT_LEN };
}
/** The event zone at this distance, or null on a quiet stretch. */
export function zoneAt(order: readonly EventKey[], metres: number): Zone | null {
  if (metres < EVENT_FROM || !order.length) return null;
  const z = zoneNo(order, Math.floor((metres - EVENT_FROM) / EVERY));
  return metres < z.to ? z : null;
}

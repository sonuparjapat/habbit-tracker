/**
 * The garage and the trophies: cars and paint jobs the player earns by playing.
 * Everything is earned, never bought. Cars open with stars or by reaching a trophy tier.
 */
import type { Body } from './components/LotBoard';

export type TrophyId = 'parks' | 'perfect' | 'reverse' | 'parallel' | 'lorry' | 'hard' | 'streak' | 'clean';
export type Stats = Record<Exclude<TrophyId, 'streak'>, number> & { run: number };

export const TROPHIES: { id: TrophyId; name: string; what: string; tiers: [number, number, number] }[] = [
  { id: 'parks', name: 'Parking Pro', what: 'Park any car', tiers: [10, 50, 200] },
  { id: 'perfect', name: 'Three-Star Driver', what: 'Park with three stars', tiers: [5, 30, 120] },
  { id: 'reverse', name: 'Reverse Master', what: 'Win a reverse-in level', tiers: [5, 25, 80] },
  { id: 'parallel', name: 'Kerb Hugger', what: 'Win a parallel-parking level', tiers: [3, 15, 50] },
  { id: 'lorry', name: 'Big Rig', what: 'Park a van or a lorry', tiers: [3, 15, 50] },
  { id: 'hard', name: 'Nerves of Steel', what: 'Beat a Hard level', tiers: [3, 15, 60] },
  { id: 'clean', name: 'Clean Streak', what: 'Three-star parks in a row', tiers: [3, 10, 25] },
  { id: 'streak', name: 'Every Day', what: 'Daily lot streak (days)', tiers: [3, 7, 30] },
];
export const MEDALS = ['Bronze', 'Silver', 'Gold'] as const;
export const MEDAL_COLORS = ['#C27A3E', '#AEB8C2', '#E8B923'] as const;

export type Skin = { id: string; name: string; body: Body; color: string; stripe?: string; need: { stars: number } | { trophy: TrophyId; tier: number } };

export const SKINS: Skin[] = [
  { id: 'red', name: 'Red Racer', body: 'sedan', color: '#E2483C', stripe: '#FFFFFF', need: { stars: 0 } },
  { id: 'sky', name: 'Sky Hatch', body: 'hatch', color: '#3D8BE8', stripe: '#DDEBFF', need: { stars: 10 } },
  { id: 'lime', name: 'Lime Sport', body: 'sedan', color: '#7BC043', stripe: '#1C2B12', need: { stars: 30 } },
  { id: 'mint', name: 'Mint Cruiser', body: 'hatch', color: '#3FC9A8', need: { trophy: 'perfect', tier: 1 } },
  { id: 'taxi', name: 'City Cab', body: 'taxi', color: '#F2C230', need: { stars: 60 } },
  { id: 'navy', name: 'Midnight SUV', body: 'suv', color: '#24365C', stripe: '#5C7DB8', need: { stars: 100 } },
  { id: 'orange', name: 'Sunset Pickup', body: 'pickup', color: '#F08A24', need: { stars: 160 } },
  { id: 'chrome', name: 'Chrome Legend', body: 'sedan', color: '#B9C2CC', stripe: '#2A2F36', need: { trophy: 'hard', tier: 1 } },
  { id: 'pearl', name: 'Pearl Coupe', body: 'sedan', color: '#F4F1EA', stripe: '#D4A93A', need: { stars: 240 } },
  { id: 'flame', name: 'Flame Streak', body: 'sedan', color: '#C8102E', stripe: '#FFB000', need: { trophy: 'streak', tier: 1 } },
  { id: 'violet', name: 'Neon Violet', body: 'sedan', color: '#8E4DE0', stripe: '#F2F2F2', need: { stars: 350 } },
  { id: 'storm', name: 'Storm SUV', body: 'suv', color: '#3A4048', stripe: '#F2C23A', need: { trophy: 'lorry', tier: 1 } },
  { id: 'gold', name: 'Gold Pro', body: 'sedan', color: '#E8B923', stripe: '#1A1A1A', need: { stars: 600 } },
  { id: 'ice', name: 'Ice Runner', body: 'sedan', color: '#DFF3FF', stripe: '#3D8BE8', need: { trophy: 'clean', tier: 2 } },
  { id: 'black', name: 'Night Pro', body: 'sedan', color: '#1B1E23', stripe: '#E2483C', need: { stars: 1000 } },
];

/** What a trophy stands at: its value, the medals reached (0–3) and the next goal. */
export function trophyState(id: TrophyId, value: number) {
  const t = TROPHIES.find((x) => x.id === id)!;
  const medals = t.tiers.filter((n) => value >= n).length;
  return { value, medals, next: medals < 3 ? t.tiers[medals] : null, prev: medals ? t.tiers[medals - 1] : 0 };
}

export const trophyValue = (stats: Stats, bestStreak: number, id: TrophyId) => (id === 'streak' ? bestStreak : stats[id]);

export function skinOpen(skin: Skin, stars: number, stats: Stats, bestStreak: number) {
  if ('stars' in skin.need) return stars >= skin.need.stars;
  return trophyState(skin.need.trophy, trophyValue(stats, bestStreak, skin.need.trophy)).medals > skin.need.tier;
}

/** How a locked car is earned, in a few words. */
export function needText(skin: Skin) {
  if ('stars' in skin.need) return `★ ${skin.need.stars}`;
  const n = skin.need;
  const t = TROPHIES.find((x) => x.id === n.trophy)!;
  return `${MEDALS[n.tier]} ${t.name}`;
}

/** The next star-earned car still locked, with how far along the player is. */
export function nextStarCar(stars: number) {
  const list = SKINS.filter((s) => 'stars' in s.need && (s.need as { stars: number }).stars > stars);
  if (!list.length) return null;
  const skin = list[0];
  const need = (skin.need as { stars: number }).stars;
  const prevNeed = Math.max(0, ...SKINS.filter((s) => 'stars' in s.need && (s.need as { stars: number }).stars <= stars).map((s) => (s.need as { stars: number }).stars));
  return { skin, need, progress: (stars - prevNeed) / (need - prevNeed) };
}

export const skinById = (id: string) => SKINS.find((s) => s.id === id) ?? SKINS[0];

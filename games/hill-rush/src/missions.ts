// Missions: three goals are always active. Finish one, collect coins, and a new, slightly harder one appears.
// Pure TypeScript (no React), so it is tested in Node. Missions are made from a counter, so they are the same on every phone.
import { STAGES, STAGE_KEYS, isStageOpen, makeRng, type StageKey } from './engine/hill.ts';

export type MissionKind = 'dist' | 'coins' | 'flips' | 'air' | 'fuels' | 'boosts' | 'stage' | 'total' | 'events';
export type Mission = { kind: MissionKind; target: number; stage?: StageKey; reward: number; progress: number };
/** What one finished drive adds up to. */
export type RunStats = { stage: StageKey; metres: number; coins: number; flips: number; bestAir: number; fuels: number; boosts: number; daily: boolean; events?: number };
export type MissionState = { slots: Mission[]; done: number };

const round = (n: number, to: number) => Math.max(to, Math.round(n / to) * to);

export function describe(m: Mission): string {
  switch (m.kind) {
    case 'dist': return `Drive ${m.target} m in one drive`;
    case 'coins': return `Collect ${m.target} coins in one drive`;
    case 'flips': return `Do ${m.target} flip${m.target > 1 ? 's' : ''} in one drive`;
    case 'air': return `Stay in the air ${m.target} s in one jump`;
    case 'fuels': return `Pick up ${m.target} fuel cans in one drive`;
    case 'boosts': return `Hit ${m.target} boost pads in one drive`;
    case 'stage': return `Reach ${m.target} m in ${STAGES[m.stage ?? 'hills'].name}`;
    case 'total': return `Drive ${m.target} m in total`;
    case 'events': return `Meet ${m.target} road events in one drive`;
  }
}

/** Make the mission with number `n` (n counts every mission ever made). Harder as the player completes more. */
export function makeMission(n: number, taken: MissionKind[], best: Partial<Record<StageKey, number>>): Mission {
  const rng = makeRng(n * 7919 + 13);
  const tier = Math.floor(n / 3); // gets harder every three missions
  const kinds: MissionKind[] = ['dist', 'coins', 'flips', 'air', 'fuels', 'boosts', 'stage', 'total', 'events'];
  let kind = kinds[Math.floor(rng() * kinds.length)];
  for (let i = 0; i < 8 && taken.includes(kind); i++) kind = kinds[(kinds.indexOf(kind) + 1) % kinds.length];
  const reward = (base: number) => Math.round(base * (1 + 0.35 * tier) / 5) * 5;
  switch (kind) {
    case 'dist': return { kind, target: round(250 + 120 * tier, 50), reward: reward(40), progress: 0 };
    case 'coins': return { kind, target: round(25 + 12 * tier, 5), reward: reward(40), progress: 0 };
    case 'flips': return { kind, target: 1 + Math.floor(tier / 2), reward: reward(50), progress: 0 };
    case 'air': return { kind, target: Math.round((1.2 + 0.2 * tier) * 2) / 2, reward: reward(45), progress: 0 };
    case 'fuels': return { kind, target: 2 + Math.floor(tier / 2), reward: reward(40), progress: 0 };
    case 'boosts': return { kind, target: 2 + Math.floor(tier / 2), reward: reward(35), progress: 0 };
    case 'stage': {
      const open = STAGE_KEYS.filter((k) => isStageOpen(k, best));
      const stage = open[Math.floor(rng() * open.length)];
      return { kind, stage, target: round(STAGES[stage].unlockAt * 0.6 + 200 + 100 * tier, 50), reward: reward(60 * STAGES[stage].mul), progress: 0 };
    }
    case 'events': return { kind, target: Math.min(9, 2 + Math.floor(tier / 2)), reward: reward(45), progress: 0 };
    case 'total': return { kind, target: round(1200 + 700 * tier, 100), reward: reward(60), progress: 0 };
  }
}

export function freshMissions(best: Partial<Record<StageKey, number>> = {}): MissionState {
  const slots: Mission[] = [];
  for (let i = 0; i < 3; i++) slots.push(makeMission(i, slots.map((m) => m.kind), best));
  return { slots, done: 0 };
}

/** The value a finished drive gives to a mission (single-drive goals use this drive only). */
function value(m: Mission, s: RunStats): number {
  switch (m.kind) {
    case 'dist': return s.metres;
    case 'coins': return s.coins;
    case 'flips': return s.flips;
    case 'air': return s.bestAir;
    case 'fuels': return s.fuels;
    case 'boosts': return s.boosts;
    case 'stage': return s.stage === m.stage && !s.daily ? s.metres : 0;
    case 'total': return s.metres;
    case 'events': return s.events ?? 0;
  }
}

/** Add one finished drive to the missions. Returns the new state and the missions that were just completed. */
export function applyRun(state: MissionState, s: RunStats, best: Partial<Record<StageKey, number>>): { state: MissionState; completed: Mission[] } {
  const completed: Mission[] = [];
  let done = state.done;
  const slots = state.slots.map((m) => ({ ...m }));
  for (let i = 0; i < slots.length; i++) {
    const m = slots[i];
    m.progress = m.kind === 'total' ? m.progress + value(m, s) : Math.max(m.progress, value(m, s));
    if (m.progress >= m.target) {
      completed.push({ ...m, progress: m.target });
      done++;
      slots[i] = makeMission(state.done + 3 + completed.length - 1, slots.filter((_, j) => j !== i).map((x) => x.kind), best);
    }
  }
  return { state: { slots, done }, completed };
}

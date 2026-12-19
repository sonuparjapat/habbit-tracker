import type { Run } from './engine/lexicon.ts';

/**
 * Missions: three goals at a time. Finishing one pays stars (spent on perks) and a harder one
 * takes its place, so there is always a next thing to aim for.
 * Each mission is checked against a finished run.
 */
export type MissionKind = 'long' | 'big' | 'floor' | 'words' | 'rare' | 'total' | 'daily';
export type Mission = { id: number; kind: MissionKind; n: number; stars: number };

const LADDER: Record<MissionKind, number[]> = {
  long: [6, 7, 8, 9],
  big: [60, 120, 250, 500, 900],
  floor: [3, 5, 7, 9, 11, 12, 14],
  words: [10, 16, 24, 32],
  rare: [1, 2, 3],
  total: [250, 700, 1600, 3500, 7000],
  daily: [1, 1, 1],
};
const KINDS = Object.keys(LADDER) as MissionKind[];

export function describe(m: Mission) {
  switch (m.kind) {
    case 'long':
      return `Play a ${m.n}-letter word`;
    case 'big':
      return `Score ${m.n} with one word`;
    case 'floor':
      return `Clear floor ${m.n}`;
    case 'words':
      return `Play ${m.n} words in one run`;
    case 'rare':
      return m.n === 1 ? 'Play a word with J, Q, X or Z' : `Play a word with J, Q, X or Z in ${m.n} runs`;
    case 'total':
      return `Score ${m.n} points in one run`;
    case 'daily':
      return 'Finish a daily run';
  }
}

/** A new mission of a kind, harder the more of that kind you have finished. */
export function makeMission(id: number, kind: MissionKind, done: Partial<Record<MissionKind, number>>): Mission {
  const step = Math.min(done[kind] ?? 0, LADDER[kind].length - 1);
  return { id, kind, n: LADDER[kind][step], stars: 1 + Math.min(2, Math.floor(step / 2)) };
}

export function freshMissions(): Mission[] {
  return [makeMission(1, 'floor', {}), makeMission(2, 'long', {}), makeMission(3, 'big', {})];
}

/** Which missions this finished run completes. `rareRuns` counts earlier runs with a rare letter. */
export function completedBy(missions: Mission[], run: Run, rareRuns: number): Mission[] {
  const s = run.stats;
  return missions.filter((m) => {
    switch (m.kind) {
      case 'long':
        return s.longest.length >= m.n;
      case 'big':
        return s.bestPoints >= m.n;
      case 'floor':
        return s.floorsCleared >= m.n;
      case 'words':
        return s.words >= m.n;
      case 'rare':
        return s.rare && rareRuns + 1 >= m.n;
      case 'total':
        return s.total >= m.n;
      case 'daily':
        return run.daily;
    }
  });
}

/** Replace finished missions with new ones of a kind not already showing. */
export function replace(missions: Mission[], done: Mission[], doneCount: Partial<Record<MissionKind, number>>, nextId: number, pick: () => number) {
  let id = nextId;
  const isDone = (m: Mission) => done.some((d) => d.id === m.id);
  const taken = new Set(missions.filter((m) => !isDone(m)).map((m) => m.kind)); // never show two of a kind
  return missions.map((m) => {
    if (!isDone(m)) return m;
    const options = KINDS.filter((k) => !taken.has(k) && k !== m.kind);
    const kind = options[Math.floor(pick() * options.length)] ?? m.kind;
    taken.add(kind);
    return makeMission(id++, kind, doneCount);
  });
}

import { LEVELS, type LevelData } from '../levels';
import { dailyIndex, isHard, parseLevel, type Level } from './echo';

export { isHard };

const firsts = new Map<string, number>();
/** The first level with this twist ('boss' = the first boss room); its intro card shows there. */
export function firstLevelWith(twist: string): number {
  if (!firsts.size) {
    LEVELS.forEach((d, i) => {
      for (const x of d.tw ?? []) if (!firsts.has(x)) firsts.set(x, i + 1);
    });
    firsts.set('boss', 10);
  }
  return firsts.get(twist) ?? 0;
}
export const LEVEL_COUNT = LEVELS.length;

export type Loaded = { data: LevelData; level: Level; number: number };

/** Level n (1-based). */
export function loadLevel(n: number): Loaded {
  const data = LEVELS[Math.max(0, Math.min(LEVEL_COUNT - 1, n - 1))];
  return { data, level: parseLevel(data.g, data.t), number: n };
}

/** Today's room, the same for everyone. */
export function dailyLevel(dateKey: string): Loaded {
  const data = LEVELS[dailyIndex(dateKey, LEVEL_COUNT)];
  return { data, level: parseLevel(data.g, data.t), number: 0 };
}

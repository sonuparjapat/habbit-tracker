/**
 * Missions: three small goals at a time. Finishing all three pays coins and brings three new,
 * slightly bigger ones. Plain TypeScript, so the tests can check them.
 */
import { rng } from './engine/run.ts';

export type Stats = { coins: number; jumps: number; slides: number; turns: number; near: number; powers: number; metres: number };
export const noStats = (): Stats => ({ coins: 0, jumps: 0, slides: 0, turns: 0, near: 0, powers: 0, metres: 0 });
export type Mission = { key: keyof Stats; goal: number; text: string; icon: string };

const KINDS: { key: keyof Stats; base: number; add: number; icon: string; text: (n: number) => string; from: number }[] = [
  { key: 'coins', base: 80, add: 45, icon: '💰', text: (n) => `Collect ${n} coins`, from: 0 },
  { key: 'jumps', base: 15, add: 8, icon: '⬆', text: (n) => `Jump ${n} times`, from: 0 },
  { key: 'slides', base: 8, add: 5, icon: '⬇', text: (n) => `Slide ${n} times`, from: 0 },
  { key: 'metres', base: 600, add: 350, icon: '👟', text: (n) => `Run ${n} m`, from: 0 },
  { key: 'turns', base: 5, add: 3, icon: '↪', text: (n) => `Turn ${n} corners`, from: 1 },
  { key: 'near', base: 3, add: 2, icon: '😱', text: (n) => `Dodge ${n} times at the last moment`, from: 1 },
  { key: 'powers', base: 3, add: 1, icon: '🧲', text: (n) => `Pick up ${n} powers`, from: 2 },
];
export function missionsOf(set: number): Mission[] {
  const rnd = rng(set * 733 + 5);
  const list = KINDS.filter((k) => k.from <= set);
  const out: Mission[] = [];
  while (out.length < 3) {
    const k = list.splice(Math.floor(rnd() * list.length), 1)[0];
    const goal = k.base + k.add * Math.min(set, 14);
    out.push({ key: k.key, goal, text: k.text(goal), icon: k.icon });
  }
  return out;
}
export const missionPay = (set: number) => 100 + 25 * Math.min(set, 16);

/** Adds one run's numbers. When all three goals are met, the next set starts from zero. */
export function addToMissions(set: number, prog: number[], s: Stats) {
  const next = missionsOf(set).map((m, i) => Math.min(m.goal, (prog[i] ?? 0) + s[m.key]));
  if (missionsOf(set).every((m, i) => next[i] >= m.goal)) return { set: set + 1, prog: [0, 0, 0], paid: missionPay(set) };
  return { set, prog: next, paid: 0 };
}

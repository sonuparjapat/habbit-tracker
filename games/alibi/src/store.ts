/**
 * Everything the game remembers: solved cases, stars, best times, the case you're in the middle of,
 * the daily streak and settings. Saved ONLY on this phone (AsyncStorage). Nothing is ever sent anywhere.
 * Android backup is switched off in app.json, so uninstalling the game removes all of it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { CASES, emptyMarks, type Marks } from './engine/alibi';
import type { ScreenMode } from './screen';
import { DESKS, PENS } from './theme';

export type Toggle = 'music' | 'sound' | 'vibration' | 'autoCross';
export type Settings = Record<Toggle, boolean> & { screen: ScreenMode };
/** A case being worked on: the grid marks, struck-out clues, and what it has cost so far. */
export type Progress = { id: string; marks: Marks; struck: number[]; mistakes: number; hints: number; seconds: number; tries?: number }; // tries: restarts after the clock ran out or a one-shot miss
export type Save = {
  unlocked: number; // highest case number the player may open
  stars: Record<string, number>; // case number → best stars (1–3)
  times: Record<string, number>; // case number → best time in seconds
  progress: Progress[]; // cases in progress, most recent first (up to 6)
  daily: { last: string | null; streak: number; best: number; stars: number; seconds: number };
  seenIntro: boolean;
  desk: number; // chosen desk (DESKS index)
  pen: number; // chosen pen (PENS index)
  settings: Settings;
};

const KEY = 'alibi_save_v1';
const KEEP = 6; // how many unfinished cases are remembered
const fresh = (): Save => ({
  unlocked: 1,
  stars: {},
  times: {},
  progress: [],
  daily: { last: null, streak: 0, best: 0, stars: 0, seconds: 0 },
  seenIntro: false,
  desk: 0,
  pen: 0,
  settings: { music: true, sound: true, vibration: true, autoCross: true, screen: 'upright' },
});

let state: Save = fresh();
let loaded = false;
const listeners = new Set<() => void>();

function set(next: Save) {
  state = next;
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {}); // saving can't break the game
}

/** A saved case in progress is only trusted if its shape is right (an old or damaged save is dropped). */
function validProgress(p: unknown): p is Progress {
  if (!p || typeof p !== 'object') return false;
  const q = p as Progress;
  if (typeof q.id !== 'string' || !q.marks || !Array.isArray(q.struck)) return false;
  const len = q.marks.sr?.length;
  return [9, 16, 25].includes(len) && q.marks.st?.length === len && q.marks.rt?.length === len;
}

/** Read the saved game once, when the app opens. */
export async function loadSave() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Save>;
      // Merge with defaults, so saves from older versions still load
      state = {
        ...fresh(),
        ...saved,
        unlocked: Math.min(CASES, Math.max(1, Number(saved.unlocked) || 1)),
        progress: Array.isArray(saved.progress) ? saved.progress.filter(validProgress).slice(0, KEEP) : [],
        settings: { ...fresh().settings, ...saved.settings },
        daily: { ...fresh().daily, ...saved.daily },
        desk: Math.min(DESKS.length - 1, Math.max(0, Number(saved.desk) || 0)),
        pen: Math.min(PENS.length - 1, Math.max(0, Number(saved.pen) || 0)),
      };
    }
  } catch {
    // unreadable save: start fresh rather than crash
  }
  loaded = true;
  listeners.forEach((l) => l());
}

/** Use the saved game in a screen; the screen updates whenever it changes. */
export function useSave(): Save {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}
export const isLoaded = () => loaded;
export const getSave = () => state;

/** Today's date on this phone, like "2026-12-19". */
export function todayKey(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** The saved progress for this case, or a fresh start. */
export function progressFor(id: string, n: number): Progress {
  const p = state.progress.find((x) => x.id === id);
  if (p && p.marks.sr.length === n * n) return p;
  return { id, marks: emptyMarks(n), struck: [], mistakes: 0, hints: 0, seconds: 0 };
}
export function saveProgress(p: Progress) {
  const rest = state.progress.filter((x) => x.id !== p.id);
  set({ ...state, progress: [JSON.parse(JSON.stringify(p)) as Progress, ...rest].slice(0, KEEP) });
}

/** A numbered case solved: open the next one and keep the best stars and time. */
export function finishCase(num: number, stars: number, seconds: number) {
  const key = String(num);
  const best = state.times[key];
  set({
    ...state,
    progress: state.progress.filter((x) => x.id !== key),
    unlocked: Math.min(CASES, Math.max(state.unlocked, num + 1)),
    stars: { ...state.stars, [key]: Math.max(state.stars[key] ?? 0, stars) },
    times: { ...state.times, [key]: best ? Math.min(best, seconds) : seconds },
  });
}

/** Today's case solved: keep the streak going (or start it again if a day was missed). */
export function finishDaily(stars: number, seconds: number) {
  const today = todayKey();
  const d = state.daily;
  const progress = state.progress.filter((x) => !x.id.startsWith('daily-'));
  if (d.last === today) return set({ ...state, progress });
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const streak = d.last === todayKey(yesterday) ? d.streak + 1 : 1;
  set({ ...state, progress, daily: { last: today, streak, best: Math.max(d.best, streak), stars, seconds } });
}
export const dailyDone = (s: Save) => s.daily.last === todayKey();

export function markIntroSeen() {
  if (!state.seenIntro) set({ ...state, seenIntro: true });
}

/** Choose a desk or a pen (only if it's open: enough stars). */
export function chooseDesk(i: number) {
  if (DESKS[i] && totalStars(state) >= DESKS[i].stars) set({ ...state, desk: i });
}
export function choosePen(i: number) {
  if (PENS[i] && totalStars(state) >= PENS[i].stars) set({ ...state, pen: i });
}

export function updateSettings(patch: Partial<Settings>) {
  set({ ...state, settings: { ...state.settings, ...patch } });
}

export function resetProgress() {
  set({ ...fresh(), settings: state.settings, seenIntro: true });
}

/** Total stars collected. */
export const totalStars = (s: Save) => Object.values(s.stars).reduce((a, b) => a + b, 0);
export const solvedCount = (s: Save) => Object.keys(s.stars).length;

/** Detective ranks, earned with stars. */
export const RANKS = [
  { name: 'Rookie', stars: 0 },
  { name: 'Constable', stars: 15 },
  { name: 'Sergeant', stars: 45 },
  { name: 'Detective', stars: 100 },
  { name: 'Inspector', stars: 220 },
  { name: 'Chief Inspector', stars: 420 },
  { name: 'Legend', stars: 900 },
];
export function rankOf(stars: number) {
  let i = 0;
  while (i + 1 < RANKS.length && stars >= RANKS[i + 1].stars) i++;
  return { rank: RANKS[i], next: RANKS[i + 1] ?? null, index: i };
}

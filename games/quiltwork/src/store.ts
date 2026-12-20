/**
 * Everything the game remembers: finished levels and stars, the level you're in the middle of,
 * your endless game and best score, the daily quilt and its streak, and settings.
 * Saved ONLY on this phone (AsyncStorage). Nothing is ever sent anywhere.
 * Android backup is switched off in app.json, so uninstalling the game removes all of it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { LEVELS, validEndless, type Endless, type Move } from './engine/quilt';
import type { ScreenMode } from './screen';
import { FABRIC_SETS, HOOPS } from './theme';

export type Toggle = 'music' | 'sound' | 'vibration';
export type Settings = Record<Toggle, boolean> & { screen: ScreenMode };

/** A level being played: the moves so far (the board is rebuilt from them), and what it has cost. */
export type LevelProgress = { num: number; moves: Move[]; undos: number; hints: number; seconds: number; tries: number };

export type Save = {
  unlocked: number; // highest level the player may open
  stars: Record<string, number>; // level number → best stars (1–3)
  level: LevelProgress | null;
  endless: Endless | null; // the endless game in progress
  best: number; // best endless score
  daily: { last: string | null; streak: number; bestStreak: number; score: number; game: Endless | null };
  seenIntro: boolean;
  fabricSet: number; // chosen FABRIC_SETS index
  hoop: number; // chosen HOOPS index
  settings: Settings;
};

const KEY = 'quiltwork_save_v1';
const fresh = (): Save => ({
  unlocked: 1,
  stars: {},
  level: null,
  endless: null,
  best: 0,
  daily: { last: null, streak: 0, bestStreak: 0, score: 0, game: null },
  seenIntro: false,
  fabricSet: 0,
  hoop: 0,
  settings: { music: true, sound: true, vibration: true, screen: 'upright' },
});

let state: Save = fresh();
let loaded = false;
const listeners = new Set<() => void>();

function set(next: Save) {
  state = next;
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {}); // saving can't break the game
}

const isMove = (m: unknown) => {
  const x = m as Move;
  return !!x && [x.piece, x.r, x.c].every((v) => Number.isInteger(v) && v >= 0 && v < 8);
};

/** A saved level is only trusted if its shape is right (an old or damaged save is dropped). */
function validLevel(p: unknown): p is LevelProgress {
  const q = p as LevelProgress;
  return !!q && Number.isInteger(q.num) && q.num >= 1 && q.num <= LEVELS && Array.isArray(q.moves) && q.moves.every(isMove) && Number.isFinite(q.seconds);
}

/** Read the saved game once, when the app opens. */
export async function loadSave() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Save>;
      // Merge with defaults, so saves from older versions still load
      const daily = { ...fresh().daily, ...saved.daily };
      state = {
        ...fresh(),
        ...saved,
        unlocked: Math.min(LEVELS, Math.max(1, Number(saved.unlocked) || 1)),
        level: validLevel(saved.level) ? { ...saved.level, undos: Number(saved.level.undos) || 0, hints: Number(saved.level.hints) || 0, tries: Number(saved.level.tries) || 0 } : null,
        endless: validEndless(saved.endless) && !saved.endless.daily ? saved.endless : null,
        best: Number(saved.best) || 0,
        settings: { ...fresh().settings, ...saved.settings },
        fabricSet: Math.min(FABRIC_SETS.length - 1, Math.max(0, Number(saved.fabricSet) || 0)),
        hoop: Math.min(HOOPS.length - 1, Math.max(0, Number(saved.hoop) || 0)),
        daily: { ...daily, game: validEndless(daily.game) && daily.game.daily === todayKey() ? daily.game : null },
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
/** Only the chosen fabric set / hoop: patches redraw when these change, not on every save. */
const sub = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useFabricSet = () => useSyncExternalStore(sub, () => state.fabricSet);
export const useHoop = () => useSyncExternalStore(sub, () => state.hoop);
export const isLoaded = () => loaded;
export const getSave = () => state;

/** Today's date on this phone, like "2026-12-20". */
export function todayKey(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

// ---------- levels ----------
export function saveLevel(p: LevelProgress | null) {
  set({ ...state, level: p ? (JSON.parse(JSON.stringify(p)) as LevelProgress) : null });
}

/** A level finished: open the next one and keep the best stars. */
export function finishLevel(num: number, stars: number) {
  const key = String(num);
  set({
    ...state,
    level: null,
    unlocked: Math.min(LEVELS, Math.max(state.unlocked, num + 1)),
    stars: { ...state.stars, [key]: Math.max(state.stars[key] ?? 0, stars) },
  });
}

// ---------- endless ----------
export function saveEndless(g: Endless | null) {
  set({ ...state, endless: g, best: g ? Math.max(state.best, g.score) : state.best });
}

// ---------- daily ----------
export function saveDaily(g: Endless | null) {
  set({ ...state, daily: { ...state.daily, game: g } });
}

/** Today's quilt finished: keep the best score for today and the streak going (or start it again if a day was missed). */
export function finishDaily(score: number) {
  const today = todayKey();
  const d = state.daily;
  if (d.last === today) return set({ ...state, daily: { ...d, game: null, score: Math.max(d.score, score) } });
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const streak = d.last === todayKey(yesterday) ? d.streak + 1 : 1;
  set({ ...state, daily: { last: today, streak, bestStreak: Math.max(d.bestStreak, streak), score, game: null } });
}
export const dailyDone = (s: Save) => s.daily.last === todayKey();

export function markIntroSeen() {
  if (!state.seenIntro) set({ ...state, seenIntro: true });
}

/** Choose a fabric set or a hoop (only if it's open: enough stars). */
export function chooseFabricSet(i: number) {
  if (FABRIC_SETS[i] && totalStars(state) >= FABRIC_SETS[i].stars) set({ ...state, fabricSet: i });
}
export function chooseHoop(i: number) {
  if (HOOPS[i] && totalStars(state) >= HOOPS[i].stars) set({ ...state, hoop: i });
}

export function updateSettings(patch: Partial<Settings>) {
  set({ ...state, settings: { ...state.settings, ...patch } });
}

export function resetProgress() {
  set({ ...fresh(), settings: state.settings, seenIntro: true });
}

/** Total stars collected. */
export const totalStars = (s: Save) => Object.values(s.stars).reduce((a, b) => a + b, 0);
export const doneCount = (s: Save) => Object.keys(s.stars).length;

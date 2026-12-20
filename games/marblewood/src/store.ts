/**
 * Everything the game remembers: finished mazes with their stars and best times, the daily maze and its streak,
 * and settings. Saved ONLY on this phone (AsyncStorage). Nothing is ever sent anywhere.
 * Android backup is switched off in app.json, so uninstalling the game removes all of it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { LEVELS } from './engine/maze';
import type { ScreenMode } from './screen';
import { BOARDS, MARBLES } from './theme';

export type Toggle = 'music' | 'sound' | 'vibration';
export type ControlMode = 'tilt' | 'joystick' | 'buttons';
export type Settings = Record<Toggle, boolean> & { controls: ControlMode; screen: ScreenMode };

export type Save = {
  unlocked: number; // highest level the player may open
  stars: Record<string, number>; // level number → best stars (1–3)
  times: Record<string, number>; // level number → best time in seconds
  daily: { last: string | null; streak: number; bestStreak: number; time: number; stars: number };
  seenIntro: boolean;
  marble: number; // chosen MARBLES index
  board: number; // chosen BOARDS index
  settings: Settings;
};

const KEY = 'marblewood_save_v1';
const fresh = (): Save => ({
  unlocked: 1,
  stars: {},
  times: {},
  daily: { last: null, streak: 0, bestStreak: 0, time: 0, stars: 0 },
  seenIntro: false,
  marble: 0,
  board: 0,
  settings: { music: true, sound: true, vibration: true, controls: 'tilt', screen: 'upright' },
});

let state: Save = fresh();
let loaded = false;
const listeners = new Set<() => void>();

function set(next: Save) {
  state = next;
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {}); // saving can't break the game
}

/** Read the saved game once, when the app opens. */
export async function loadSave() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Save>;
      // Merge with defaults, so saves from older versions still load
      const controls = saved.settings?.controls;
      state = {
        ...fresh(),
        ...saved,
        unlocked: Math.min(LEVELS, Math.max(1, Number(saved.unlocked) || 1)),
        stars: saved.stars && typeof saved.stars === 'object' ? saved.stars : {},
        times: saved.times && typeof saved.times === 'object' ? saved.times : {},
        settings: { ...fresh().settings, ...saved.settings, controls: controls === 'joystick' || controls === 'buttons' ? controls : 'tilt' },
        daily: { ...fresh().daily, ...saved.daily },
        marble: Math.min(MARBLES.length - 1, Math.max(0, Number(saved.marble) || 0)),
        board: Math.min(BOARDS.length - 1, Math.max(0, Number(saved.board) || 0)),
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
/** Only the chosen marble / board: the maze redraws when these change, not on every save. */
const sub = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const useMarble = () => useSyncExternalStore(sub, () => state.marble);
export const useBoard = () => useSyncExternalStore(sub, () => state.board);
export const isLoaded = () => loaded;
export const getSave = () => state;

/** Today's date on this phone, like "2026-12-20". */
export function todayKey(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** A maze finished: open the next one and keep the best stars and time. */
export function finishLevel(num: number, stars: number, seconds: number) {
  const key = String(num);
  const best = state.times[key];
  set({
    ...state,
    unlocked: Math.min(LEVELS, Math.max(state.unlocked, num + 1)),
    stars: { ...state.stars, [key]: Math.max(state.stars[key] ?? 0, stars) },
    times: { ...state.times, [key]: best ? Math.min(best, seconds) : seconds },
  });
}

/** Today's maze finished: keep the best time for today and the streak going (or start it again if a day was missed). */
export function finishDaily(seconds: number, stars: number) {
  const today = todayKey();
  const d = state.daily;
  if (d.last === today) return set({ ...state, daily: { ...d, time: Math.min(d.time || seconds, seconds), stars: Math.max(d.stars, stars) } });
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const streak = d.last === todayKey(yesterday) ? d.streak + 1 : 1;
  set({ ...state, daily: { last: today, streak, bestStreak: Math.max(d.bestStreak, streak), time: seconds, stars } });
}
export const dailyDone = (s: Save) => s.daily.last === todayKey();

export function markIntroSeen() {
  if (!state.seenIntro) set({ ...state, seenIntro: true });
}

/** Choose a marble or a board (only if it's open: enough stars). */
export function chooseMarble(i: number) {
  if (MARBLES[i] && totalStars(state) >= MARBLES[i].stars) set({ ...state, marble: i });
}
export function chooseBoard(i: number) {
  if (BOARDS[i] && totalStars(state) >= BOARDS[i].stars) set({ ...state, board: i });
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

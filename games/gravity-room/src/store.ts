/**
 * Everything the game remembers: progress, stars, daily streak and settings.
 * Saved ONLY on this phone (AsyncStorage). Nothing is ever sent anywhere.
 * Android backup is switched off in app.json, so uninstalling the game removes all of it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ScreenMode } from './screen';
import { useSyncExternalStore } from 'react';

import type { ControlMode } from './components/TurnControls';

export type Toggle = 'music' | 'sound' | 'vibration' | 'bold';
export type Settings = Record<Toggle, boolean> & { controls: ControlMode } & { screen: ScreenMode };
export type Save = {
  unlocked: number; // highest level the player may open
  stars: Record<string, number>; // level number → best stars (1–3)
  daily: { last: string | null; streak: number; best: number };
  marble: number; // chosen marble (MARBLES in theme.ts)
  room: number; // chosen room style (ROOMS in theme.ts)
  seen: string[]; // new ideas whose intro card has been shown (gems, portals, …)
  settings: Settings;
};

const KEY = 'gravityroom_save_v1';
const fresh = (): Save => ({
  unlocked: 1,
  stars: {},
  daily: { last: null, streak: 0, best: 0 },
  marble: 0,
  room: 0,
  seen: [],
  settings: { music: true, sound: true, vibration: true, bold: false, controls: 'buttons', screen: 'upright' },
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
      state = { ...fresh(), ...saved, settings: { ...fresh().settings, ...saved.settings }, daily: { ...fresh().daily, ...saved.daily } };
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

/** Today's date on this phone, like "2026-12-18". */
export function todayKey(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

export function finishLevel(level: number, stars: number) {
  const key = String(level);
  set({
    ...state,
    unlocked: Math.max(state.unlocked, level + 1),
    stars: { ...state.stars, [key]: Math.max(state.stars[key] ?? 0, stars) },
  });
}

/** Daily puzzle solved: keep the streak going (or start it again if a day was missed). */
export function finishDaily() {
  const today = todayKey();
  const d = state.daily;
  if (d.last === today) return;
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const streak = d.last === todayKey(yesterday) ? d.streak + 1 : 1;
  set({ ...state, daily: { last: today, streak, best: Math.max(d.best, streak) } });
}

export function updateSettings(patch: Partial<Settings>) {
  set({ ...state, settings: { ...state.settings, ...patch } });
}

export function resetProgress() {
  set({ ...fresh(), settings: state.settings });
}

/** Total stars collected (shown on the home screen). */
export const totalStars = (s: Save) => Object.values(s.stars).reduce((a, b) => a + b, 0);

/** A marble or room style is open once the player has collected enough stars. */
export const itemOpen = (save: Save, needStars: number) => totalStars(save) >= needStars;
export function chooseMarble(i: number) {
  set({ ...state, marble: i });
}
/** Remember that a new idea's intro card was shown, so it shows only once. */
export function markSeen(news: string) {
  if (!state.seen.includes(news)) set({ ...state, seen: [...state.seen, news] });
}
export function chooseRoom(i: number) {
  set({ ...state, room: i });
}

/**
 * Everything the game remembers: finished levels with their stars, the daily dish and its streak,
 * discovered creatures, the chosen cells and settings.
 * Saved ONLY on this phone (AsyncStorage). Nothing is ever sent anywhere.
 * Android backup is switched off in app.json, so uninstalling the game removes all of it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { LEVELS } from './engine/levels';
import { SKINS } from './theme';

export type Toggle = 'music' | 'sound' | 'vibration' | 'fast';
export type Settings = Record<Toggle, boolean> & { screen: 'upright' | 'sideways' };

export type Save = {
  unlocked: number; // highest level the player may open
  stars: Record<string, number>; // level number → best stars (1–3)
  daily: { last: string | null; streak: number; bestStreak: number; stars: number };
  creatures: string[]; // names in the album
  skin: number; // the cells in use
  seen: string[]; // NEW cards already shown
  seenIntro: boolean;
  settings: Settings;
};

const KEY = 'lifelab_save_v1';
const fresh = (): Save => ({
  unlocked: 1,
  stars: {},
  daily: { last: null, streak: 0, bestStreak: 0, stars: 0 },
  creatures: [],
  skin: 0,
  seen: [],
  seenIntro: false,
  settings: { music: true, sound: true, vibration: true, fast: false, screen: 'upright' },
});

let state: Save = fresh();
let loaded = false;
const listeners = new Set<() => void>();
function set(next: Save) {
  state = next;
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {}); // saving can't break the game
}
const whole = (v: unknown, max: number, dflt = 0) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= 0 ? Math.min(max, n) : dflt;
};

/** Read the saved game once, when the app opens. */
export async function loadSave() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Save>;
      const f = fresh();
      const st = { ...f.settings, ...saved.settings };
      // Merge with defaults, so saves from older versions still load
      state = {
        ...f,
        ...saved,
        unlocked: Math.max(1, whole(saved.unlocked, LEVELS, 1)),
        stars: saved.stars && typeof saved.stars === 'object' ? saved.stars : {},
        daily: { ...f.daily, ...saved.daily },
        creatures: Array.isArray(saved.creatures) ? saved.creatures : [],
        skin: whole(saved.skin, SKINS.length - 1),
        seen: Array.isArray(saved.seen) ? saved.seen : [],
        settings: { ...st, screen: st.screen === 'sideways' ? 'sideways' : 'upright' },
      };
    }
  } catch {
    // unreadable save: start fresh rather than crash
  }
  loaded = true;
  listeners.forEach((l) => l());
}

const sub = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** Use the saved game in a screen; the screen updates whenever it changes. */
export function useSave(): Save {
  return useSyncExternalStore(sub, () => state);
}
export const isLoaded = () => loaded;
export const getSave = () => state;

/** Today's date on this phone, like "2026-12-23". */
export function todayKey(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** A level finished: open the next one and keep the best stars. */
export function finishLevel(num: number, stars: number) {
  const key = String(num);
  slow.delete(num);
  set({
    ...state,
    unlocked: Math.min(LEVELS, Math.max(state.unlocked, num + 1)),
    stars: { ...state.stars, [key]: Math.max(state.stars[key] ?? 0, stars) },
    seenIntro: state.seenIntro || num === 1,
  });
}
/** Today's dish finished: keep the best for today and the streak going (or start it again if a day was missed). */
export function finishDaily(stars: number) {
  const today = todayKey();
  const d = state.daily;
  let daily = { ...d, stars: Math.max(d.stars, stars) };
  if (d.last !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const streak = d.last === todayKey(yesterday) ? d.streak + 1 : 1;
    daily = { last: today, streak, bestStreak: Math.max(d.bestStreak, streak), stars };
  }
  set({ ...state, daily });
}
export const dailyDone = (s: Save) => s.daily.last === todayKey();

/** Puts creatures in the album. Gives back the names that were not there yet. */
export function discover(names: string[]): string[] {
  const fresh = [...new Set(names)].filter((n) => !state.creatures.includes(n));
  if (fresh.length) set({ ...state, creatures: [...state.creatures, ...fresh] });
  return fresh;
}

/** Fair clocks: every time's-up on a level gives 25% more time on the next try, up to double. Kept while the game is open. */
const slow = new Map<number, number>();
export const timeUpOn = (num: number) => slow.set(num, Math.min(4, (slow.get(num) ?? 0) + 1));
export const clockBonus = (num: number) => 1 + 0.25 * (slow.get(num) ?? 0);

export function markSeen(key: string) {
  if (!state.seen.includes(key)) set({ ...state, seen: [...state.seen, key] });
}
export function chooseSkin(i: number) {
  if (SKINS[i] && totalStars(state) >= SKINS[i].stars) set({ ...state, skin: i });
}
export function updateSettings(patch: Partial<Settings>) {
  set({ ...state, settings: { ...state.settings, ...patch } });
}
export const turnScreen = () => updateSettings({ screen: state.settings.screen === 'upright' ? 'sideways' : 'upright' });
export function resetProgress() {
  set({ ...fresh(), settings: state.settings, seenIntro: true });
}
/** Total stars collected. */
export const totalStars = (s: Save) => Object.values(s.stars).reduce((a, b) => a + b, 0);
export const doneCount = (s: Save) => Object.keys(s.stars).length;

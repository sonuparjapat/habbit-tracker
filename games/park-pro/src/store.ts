/**
 * Everything the game remembers: finished levels with their stars and best times, the daily lot and its streak,
 * and settings. Saved ONLY on this phone (AsyncStorage). Nothing is ever sent anywhere.
 * Android backup is switched off in app.json, so uninstalling the game removes all of it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { LEVELS } from './engine/park';
import type { ScreenMode } from './screen';
import { SKINS, skinOpen, type Stats } from './garage';

export type Toggle = 'music' | 'sound' | 'vibration';
export type ControlMode = 'wheel' | 'buttons' | 'joystick' | 'tilt';
export type Settings = Record<Toggle, boolean> & { controls: ControlMode; screen: ScreenMode };

export type Save = {
  unlocked: number; // highest level the player may open
  stars: Record<string, number>; // level number → best stars (1–3)
  times: Record<string, number>; // level number → best time in seconds
  daily: { last: string | null; streak: number; bestStreak: number; time: number; stars: number };
  seenIntro: boolean;
  settings: Settings;
  car: string; // the car the player drives (see garage.ts)
  stats: Stats; // counts for the trophies
};

const KEY = 'parkpro_save_v1';
const fresh = (): Save => ({
  unlocked: 1,
  stars: {},
  times: {},
  daily: { last: null, streak: 0, bestStreak: 0, time: 0, stars: 0 },
  seenIntro: false,
  car: 'red',
  stats: { parks: 0, perfect: 0, reverse: 0, parallel: 0, lorry: 0, hard: 0, clean: 0, run: 0 },
  settings: { music: true, sound: true, vibration: true, controls: 'wheel', screen: 'upright' },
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
        settings: { ...fresh().settings, ...saved.settings, controls: controls === 'joystick' || controls === 'buttons' || controls === 'tilt' ? controls : 'wheel' },
        daily: { ...fresh().daily, ...saved.daily },
        stats: { ...fresh().stats, ...saved.stats },
        car: typeof saved.car === 'string' ? saved.car : 'red',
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

/** Today's date on this phone, like "2026-12-20". */
export function todayKey(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

/** A level finished: open the next one and keep the best stars and time. */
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

/** Today's lot finished: keep the best time for today and the streak going (or start it again if a day was missed). */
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

/** What kind of park it was, for the trophies. */
export type ParkInfo = { stars: number; reverse: boolean; parallel: boolean; lorry: boolean; hard: boolean };

/** Count a finished park towards the trophies. Call it after finishLevel / finishDaily. */
export function recordPark(p: ParkInfo) {
  const st = state.stats;
  const perfect = p.stars >= 3;
  const run = perfect ? st.run + 1 : 0;
  set({
    ...state,
    stats: {
      parks: st.parks + 1,
      perfect: st.perfect + (perfect ? 1 : 0),
      reverse: st.reverse + (p.reverse ? 1 : 0),
      parallel: st.parallel + (p.parallel ? 1 : 0),
      lorry: st.lorry + (p.lorry ? 1 : 0),
      hard: st.hard + (p.hard ? 1 : 0),
      run,
      clean: Math.max(st.clean, run),
    },
  });
}

/** The ids of every car the player has earned. */
export const openCars = (s: Save) => SKINS.filter((k) => skinOpen(k, totalStars(s), s.stats, s.daily.bestStreak)).map((k) => k.id);

export function selectCar(id: string) {
  if (openCars(state).includes(id)) set({ ...state, car: id });
}

export function markIntroSeen() {
  if (!state.seenIntro) set({ ...state, seenIntro: true });
}

export function updateSettings(patch: Partial<Settings>) {
  set({ ...state, settings: { ...state.settings, ...patch } });
}

export function resetProgress() {
  set({ ...fresh(), settings: state.settings, seenIntro: true, car: 'red' });
}

/** Total stars collected. */
export const totalStars = (s: Save) => Object.values(s.stars).reduce((a, b) => a + b, 0);
export const doneCount = (s: Save) => Object.keys(s.stars).length;

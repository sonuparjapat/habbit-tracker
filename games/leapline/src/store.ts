/**
 * Everything the game remembers: finished tracks with their stars, the daily track and its streak,
 * the endless record, the chosen outfit, trail and skin tone, and settings.
 * Saved ONLY on this phone (AsyncStorage). Nothing is ever sent anywhere.
 * Android backup is switched off in app.json, so uninstalling the game removes all of it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { LEVELS } from './engine/run';
import { OUTFITS, SKINS, TRAILS } from './theme';

export type Toggle = 'music' | 'sound' | 'vibration' | 'lowFx';
export type ControlMode = 'split' | 'buttons' | 'swipe';
export type Settings = Record<Toggle, boolean> & { controls: ControlMode };

export type Save = {
  unlocked: number; // highest level the player may open
  stars: Record<string, number>; // level number → best stars (1–3)
  daily: { last: string | null; streak: number; bestStreak: number; stars: number; coins: number };
  endless: { best: number; runs: number };
  totals: { jumps: number; slides: number; coins: number; metres: number };
  seenIntro: boolean;
  outfit: number;
  trail: number;
  skin: number;
  settings: Settings;
};

const KEY = 'leapline_save_v1';
const fresh = (): Save => ({
  unlocked: 1,
  stars: {},
  daily: { last: null, streak: 0, bestStreak: 0, stars: 0, coins: 0 },
  endless: { best: 0, runs: 0 },
  totals: { jumps: 0, slides: 0, coins: 0, metres: 0 },
  seenIntro: false,
  outfit: 0,
  trail: 0,
  skin: 1,
  settings: { music: true, sound: true, vibration: true, lowFx: false, controls: 'split' },
});

let state: Save = fresh();
let loaded = false;
const listeners = new Set<() => void>();

function set(next: Save) {
  state = next;
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {}); // saving can't break the game
}

const clamp = (v: unknown, max: number, dflt = 0) => Math.min(max, Math.max(0, Math.floor(Number(v)))) || dflt;

/** Read the saved game once, when the app opens. */
export async function loadSave() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const saved = JSON.parse(raw) as Partial<Save>;
      const controls = saved.settings?.controls;
      // Merge with defaults, so saves from older versions still load
      state = {
        ...fresh(),
        ...saved,
        unlocked: Math.min(LEVELS, Math.max(1, Number(saved.unlocked) || 1)),
        stars: saved.stars && typeof saved.stars === 'object' ? saved.stars : {},
        daily: { ...fresh().daily, ...saved.daily },
        endless: { ...fresh().endless, ...saved.endless },
        totals: { ...fresh().totals, ...saved.totals },
        settings: { ...fresh().settings, ...saved.settings, controls: controls === 'buttons' || controls === 'swipe' ? controls : 'split' },
        outfit: clamp(saved.outfit, OUTFITS.length - 1),
        trail: clamp(saved.trail, TRAILS.length - 1),
        skin: saved.skin === 0 ? 0 : clamp(saved.skin, SKINS.length - 1, 1),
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
/** Only the runner's look: the game canvas reads these without re-rendering on every save. */
export const useLook = () => useSyncExternalStore(sub, () => state.outfit * 100 + state.trail * 10 + state.skin);
export const isLoaded = () => loaded;
export const getSave = () => state;

/** Today's date on this phone, like "2026-12-23". */
export function todayKey(date = new Date()) {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

type Stats = { jumps: number; slides: number; coins: number; metres: number };
const addTotals = (s: Stats) => ({
  jumps: state.totals.jumps + s.jumps,
  slides: state.totals.slides + s.slides,
  coins: state.totals.coins + s.coins,
  metres: state.totals.metres + Math.round(s.metres),
});

/** A track finished: open the next one and keep the best stars. */
export function finishLevel(num: number, stars: number, s: Stats) {
  const key = String(num);
  fails.delete(num);
  set({
    ...state,
    unlocked: Math.min(LEVELS, Math.max(state.unlocked, num + 1)),
    stars: { ...state.stars, [key]: Math.max(state.stars[key] ?? 0, stars) },
    totals: addTotals(s),
    seenIntro: state.seenIntro || num === 1,
  });
}

/** Today's track finished: keep the best for today and the streak going (or start it again if a day was missed). */
export function finishDaily(stars: number, s: Stats) {
  const today = todayKey();
  const d = state.daily;
  if (d.last === today) return set({ ...state, totals: addTotals(s), daily: { ...d, stars: Math.max(d.stars, stars), coins: Math.max(d.coins, s.coins) } });
  const yesterday = new Date();
  yesterday.setDate(yesterday.getDate() - 1);
  const streak = d.last === todayKey(yesterday) ? d.streak + 1 : 1;
  set({ ...state, totals: addTotals(s), daily: { last: today, streak, bestStreak: Math.max(d.bestStreak, streak), stars, coins: s.coins } });
}
export const dailyDone = (s: Save) => s.daily.last === todayKey();

/** An endless run is over: keep the record. Returns true for a new record. */
export function finishEndless(s: Stats) {
  const metres = Math.floor(s.metres);
  const record = metres > state.endless.best;
  set({ ...state, totals: addTotals(s), endless: { best: Math.max(state.endless.best, metres), runs: state.endless.runs + 1 } });
  return record;
}

/** Save the totals of a run that was left before the end (jumps and coins still count in the locker room). */
export const addRun = (s: Stats) => set({ ...state, totals: addTotals(s) });

/**
 * Fair retries: every two tries in a row that run out of hearts on the same track give one more
 * heart next time (up to 5). Kept only while the game is open.
 */
const fails = new Map<number, number>();
export const failLevel = (num: number) => fails.set(num, (fails.get(num) ?? 0) + 1);
export const heartsFor = (num: number) => Math.min(5, 3 + Math.floor((fails.get(num) ?? 0) / 2));

export function markIntroSeen() {
  if (!state.seenIntro) set({ ...state, seenIntro: true });
}

export function chooseOutfit(i: number) {
  if (OUTFITS[i] && totalStars(state) >= OUTFITS[i].stars) set({ ...state, outfit: i });
}
export function chooseTrail(i: number) {
  if (TRAILS[i] && totalStars(state) >= TRAILS[i].stars) set({ ...state, trail: i });
}
export function chooseSkin(i: number) {
  if (SKINS[i]) set({ ...state, skin: i });
}

export function updateSettings(patch: Partial<Settings>) {
  set({ ...state, settings: { ...state.settings, ...patch } });
}

export function resetProgress() {
  set({ ...fresh(), settings: state.settings, skin: state.skin, seenIntro: true });
}

/** Total stars collected. */
export const totalStars = (s: Save) => Object.values(s.stars).reduce((a, b) => a + b, 0);
export const doneCount = (s: Save) => Object.keys(s.stars).length;

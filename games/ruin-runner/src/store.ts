/**
 * Everything the game remembers: finished levels with their stars, the daily path and its streak,
 * the endless record, coins, missions, heroes and settings.
 * Saved ONLY on this phone (AsyncStorage). Nothing is ever sent anywhere.
 * Android backup is switched off in app.json, so uninstalling the game removes all of it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { LEVELS } from './engine/run';
import { addToMissions, type Stats } from './missions';
import { HEROES, SKINS, TRAILS } from './theme';

export type Toggle = 'music' | 'sound' | 'vibration' | 'lowFx';
export type ControlMode = 'swipe' | 'tap' | 'buttons';
export type Settings = Record<Toggle, boolean> & { controls: ControlMode; screen: 'upright' | 'sideways' };

export type Save = {
  unlocked: number; // highest level the player may open
  stars: Record<string, number>; // level number → best stars (1–3)
  daily: { last: string | null; streak: number; bestStreak: number; stars: number };
  endless: { best: number; runs: number };
  coins: number; // to spend on heroes
  missions: { set: number; prog: number[] };
  heroes: number[]; // the ones bought
  hero: number;
  trail: number;
  skin: number;
  seen: string[]; // NEW cards already shown
  seenIntro: boolean;
  settings: Settings;
};

const KEY = 'ruin_runner_save_v1';
const fresh = (): Save => ({
  unlocked: 1,
  stars: {},
  daily: { last: null, streak: 0, bestStreak: 0, stars: 0 },
  endless: { best: 0, runs: 0 },
  coins: 0,
  missions: { set: 0, prog: [0, 0, 0] },
  heroes: [0],
  hero: 0,
  trail: 0,
  skin: 1,
  seen: [],
  seenIntro: false,
  settings: { music: true, sound: true, vibration: true, lowFx: false, controls: 'swipe', screen: 'upright' },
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
      const heroes = [...new Set([0, ...(Array.isArray(saved.heroes) ? saved.heroes : []).filter((i) => HEROES[i])])];
      const hero = whole(saved.hero, HEROES.length - 1);
      const st = { ...f.settings, ...saved.settings };
      // Merge with defaults, so saves from older versions still load
      state = {
        ...f,
        ...saved,
        unlocked: Math.max(1, whole(saved.unlocked, LEVELS, 1)),
        stars: saved.stars && typeof saved.stars === 'object' ? saved.stars : {},
        daily: { ...f.daily, ...saved.daily },
        endless: { ...f.endless, ...saved.endless },
        coins: whole(saved.coins, 1e9),
        missions: { set: whole(saved.missions?.set, 1e6), prog: Array.isArray(saved.missions?.prog) ? saved.missions.prog.map((p) => whole(p, 1e9)) : [0, 0, 0] },
        heroes,
        hero: heroes.includes(hero) ? hero : 0,
        trail: whole(saved.trail, TRAILS.length - 1),
        skin: whole(saved.skin, SKINS.length - 1, 1),
        seen: Array.isArray(saved.seen) ? saved.seen : [],
        settings: { ...st, controls: st.controls === 'tap' || st.controls === 'buttons' ? st.controls : 'swipe', screen: st.screen === 'sideways' ? 'sideways' : 'upright' },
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

/** Coins and missions of one run, added to the save. Returns the new parts and what the missions paid. */
function earned(s: Stats) {
  const m = addToMissions(state.missions.set, state.missions.prog, s);
  return { paid: m.paid, part: { coins: state.coins + s.coins + m.paid, missions: { set: m.set, prog: m.prog } } };
}

/** A level finished: open the next one and keep the best stars. Returns the mission reward (0 if none). */
export function finishLevel(num: number, stars: number, s: Stats) {
  const key = String(num);
  const e = earned(s);
  fails.delete(num);
  set({
    ...state,
    ...e.part,
    unlocked: Math.min(LEVELS, Math.max(state.unlocked, num + 1)),
    stars: { ...state.stars, [key]: Math.max(state.stars[key] ?? 0, stars) },
    seenIntro: state.seenIntro || num === 1,
  });
  return e.paid;
}
/** Today's path finished: keep the best for today and the streak going (or start it again if a day was missed). */
export function finishDaily(stars: number, s: Stats) {
  const e = earned(s);
  const today = todayKey();
  const d = state.daily;
  let daily = { ...d, stars: Math.max(d.stars, stars) };
  if (d.last !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const streak = d.last === todayKey(yesterday) ? d.streak + 1 : 1;
    daily = { last: today, streak, bestStreak: Math.max(d.bestStreak, streak), stars };
  }
  set({ ...state, ...e.part, daily });
  return e.paid;
}
export const dailyDone = (s: Save) => s.daily.last === todayKey();
/** An endless run is over: keep the record. */
export function finishEndless(s: Stats) {
  const e = earned(s);
  const metres = Math.floor(s.metres);
  const record = metres > state.endless.best;
  set({ ...state, ...e.part, endless: { best: Math.max(state.endless.best, metres), runs: state.endless.runs + 1 } });
  return { record, paid: e.paid };
}
/** A run that ended early still counts for coins and missions. */
export function addRun(s: Stats) {
  const e = earned(s);
  set({ ...state, ...e.part });
  return e.paid;
}

/**
 * Fair retries: every two tries in a row that run out of hearts on the same level give one more
 * heart next time (up to 5). Kept only while the game is open.
 */
const fails = new Map<number, number>();
export const failLevel = (num: number) => fails.set(num, (fails.get(num) ?? 0) + 1);
export const heartsFor = (num: number) => Math.min(5, 3 + Math.floor((fails.get(num) ?? 0) / 2));

export function markSeen(key: string) {
  if (!state.seen.includes(key)) set({ ...state, seen: [...state.seen, key] });
}
/** Choose a hero, buying it first if there are enough coins. Returns true when it was just bought. */
export function chooseHero(i: number) {
  const h = HEROES[i];
  if (!h) return false;
  if (state.heroes.includes(i)) {
    set({ ...state, hero: i });
    return false;
  }
  if (state.coins < h.cost) return false;
  set({ ...state, coins: state.coins - h.cost, heroes: [...state.heroes, i], hero: i });
  return true;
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
export const turnScreen = () => updateSettings({ screen: state.settings.screen === 'upright' ? 'sideways' : 'upright' });
export function resetProgress() {
  set({ ...fresh(), settings: state.settings, skin: state.skin, seenIntro: true });
}
/** Total stars collected. */
export const totalStars = (s: Save) => Object.values(s.stars).reduce((a, b) => a + b, 0);
export const doneCount = (s: Save) => Object.keys(s.stars).length;

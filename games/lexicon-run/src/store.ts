/**
 * Everything the game remembers: the run in progress (so a closed app carries on), records,
 * unlocked relics, perks, missions, the daily streak and settings.
 * Saved ONLY on this phone (AsyncStorage). Nothing is ever sent anywhere.
 * Android backup is switched off in app.json, so uninstalling the game removes all of it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { createRun, dailySeed, RELIC_KEYS, RELICS, STARTER_RELICS, type Perks, type RelicKey, type Run } from './engine/lexicon.ts';
import { completedBy, freshMissions, replace, type Mission, type MissionKind } from './missions.ts';
import type { ScreenMode } from './screen';

export type Toggle = 'music' | 'sound' | 'vibration';
export type Settings = Record<Toggle, boolean> & { screen: ScreenMode };
export type PerkKey = keyof Perks;
export type Save = {
  run: Run | null; // the run in progress
  bestFloor: number;
  bestWord: { word: string; points: number };
  longest: string;
  wins: number;
  runs: number;
  words: number;
  rareRuns: number;
  stars: number; // from missions, spent on perks
  perks: Perks;
  unlocked: RelicKey[];
  missions: Mission[];
  missionsDone: Partial<Record<MissionKind, number>>;
  nextMissionId: number;
  daily: { last: string | null; streak: number; best: number; bestFloor: number; todayFloor: number; todayKey: string | null };
  seenIntro: boolean;
  seenTw: string[]; // floor twists already explained (their NEW card shows once)
  tileSet: number; // chosen tile set (TILE_SETS in theme.ts)
  library: number; // chosen library room (LIBRARIES in theme.ts)
  settings: Settings;
};

const KEY = 'lexiconrun_save_v1';
const fresh = (): Save => ({
  run: null,
  bestFloor: 0,
  bestWord: { word: '', points: 0 },
  longest: '',
  wins: 0,
  runs: 0,
  words: 0,
  rareRuns: 0,
  stars: 0,
  perks: { headStart: 0, spare: 0, sharpEye: 0, hints: 0 },
  unlocked: [...STARTER_RELICS],
  missions: freshMissions(),
  missionsDone: {},
  nextMissionId: 4,
  daily: { last: null, streak: 0, best: 0, bestFloor: 0, todayFloor: 0, todayKey: null },
  seenIntro: false,
  seenTw: [],
  tileSet: 0,
  library: 0,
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
        settings: { ...fresh().settings, ...saved.settings },
        daily: { ...fresh().daily, ...saved.daily },
        perks: { ...fresh().perks, ...saved.perks },
        unlocked: (saved.unlocked ?? STARTER_RELICS).filter((r) => r in RELICS),
      };
      // a broken saved run must never trap the player: drop it
      if (state.run && (!Array.isArray(state.run.hand) || typeof state.run.floor !== 'number')) state = { ...state, run: null };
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

/** Start a new run (or today's daily run). Any unfinished run is replaced. */
export function startRun(daily: boolean) {
  // an unfinished run still counts (records, missions, and today's daily attempt)
  if (state.run) endRun(state.run);
  const run = daily
    ? createRun({ seed: dailySeed(todayKey()), daily: true })
    : createRun({ seed: (Date.now() ^ Math.floor(Math.random() * 1e9)) >>> 0, perks: state.perks, unlocked: state.unlocked });
  set({ ...state, run, runs: state.runs + 1 });
  return run;
}

/** Save the run after every move (a copy, so the screen notices the change). */
export function saveRun(run: Run) {
  set({ ...state, run: JSON.parse(JSON.stringify(run)) as Run });
}

export type RunEnd = { missions: Mission[]; unlockedNow: RelicKey[]; newBestFloor: boolean; newBestWord: boolean; starsEarned: number };
/** The run is over (lost, or you stopped after winning): records, unlocks, missions. */
export function endRun(run: Run): RunEnd {
  const s = run.stats;
  const done = completedBy(state.missions, run, state.rareRuns);
  const doneCount = { ...state.missionsDone };
  for (const m of done) doneCount[m.kind] = (doneCount[m.kind] ?? 0) + 1;
  const starsEarned = done.reduce((a, m) => a + m.stars, 0);
  const won = s.floorsCleared >= 12;
  const words = state.words + s.words;
  // relics unlock by doing things
  const can: Partial<Record<RelicKey, boolean>> = {
    lucky_seven: s.sevens > 0,
    rare_gems: s.rare,
    bookends: s.floorsCleared >= 6,
    steady: s.bestPoints >= 300,
    last_word: s.floorsCleared >= 9,
    lone_vowel: s.loneSix,
    quill: words >= 150,
    deep_pockets: won,
  };
  const unlockedNow = RELIC_KEYS.filter((k) => can[k] && !state.unlocked.includes(k));
  const newBestFloor = s.floorsCleared > state.bestFloor;
  const newBestWord = s.bestPoints > state.bestWord.points;
  const today = todayKey();
  let daily = state.daily;
  if (run.daily) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const firstToday = daily.last !== today;
    const streak = !firstToday ? daily.streak : daily.last === todayKey(yesterday) ? daily.streak + 1 : 1;
    daily = {
      last: today,
      streak,
      best: Math.max(daily.best, streak),
      bestFloor: Math.max(daily.bestFloor, s.floorsCleared),
      todayKey: today,
      todayFloor: daily.todayKey === today ? Math.max(daily.todayFloor, s.floorsCleared) : s.floorsCleared,
    };
  }
  let seed = run.rs >>> 0;
  const pick = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  set({
    ...state,
    run: null,
    bestFloor: Math.max(state.bestFloor, s.floorsCleared),
    bestWord: newBestWord ? { word: s.bestWord, points: s.bestPoints } : state.bestWord,
    longest: s.longest.length > state.longest.length ? s.longest : state.longest,
    wins: state.wins + (won ? 1 : 0),
    words,
    rareRuns: state.rareRuns + (s.rare ? 1 : 0),
    stars: state.stars + starsEarned,
    unlocked: [...state.unlocked, ...unlockedNow],
    missions: replace(state.missions, done, doneCount, state.nextMissionId, pick),
    missionsDone: doneCount,
    nextMissionId: state.nextMissionId + done.length,
    daily,
  });
  return { missions: done, unlockedNow, newBestFloor, newBestWord, starsEarned };
}

/** Permanent perks, bought with stars from missions. */
export const PERKS: Record<PerkKey, { name: string; text: string; icon: string; costs: number[] }> = {
  headStart: { name: 'Head Start', text: '+3 coins at the start of every run', icon: '💰', costs: [3, 5, 8] },
  spare: { name: 'Spare Swap', text: '+1 swap on every floor', icon: '🔄', costs: [6] },
  sharpEye: { name: 'Sharp Eye', text: 'The shop shows 4 relics instead of 3', icon: '👁️', costs: [6] },
  hints: { name: 'Bookmark', text: '+1 hint in every run', icon: '🔖', costs: [3, 5] },
};
export function buyPerk(k: PerkKey) {
  const lvl = state.perks[k];
  const cost = PERKS[k].costs[lvl];
  if (cost === undefined || state.stars < cost) return false;
  set({ ...state, stars: state.stars - cost, perks: { ...state.perks, [k]: lvl + 1 } });
  return true;
}

export function markTwistSeen(t: string) {
  if (!state.seenTw.includes(t)) set({ ...state, seenTw: [...state.seenTw, t] });
}

export function markIntroSeen() {
  if (!state.seenIntro) set({ ...state, seenIntro: true });
}

export function updateSettings(patch: Partial<Settings>) {
  set({ ...state, settings: { ...state.settings, ...patch } });
}

export function resetProgress() {
  set({ ...fresh(), settings: state.settings, seenIntro: true });
}

export const dailyDoneToday = (s: Save) => s.daily.todayKey === todayKey() && s.daily.last === todayKey();

/** Tile sets open by words played in all runs; library rooms open by the best floor reached. */
export const tileSetOpen = (save: Save, words: number) => save.words >= words;
export const libraryOpen = (save: Save, floor: number) => save.bestFloor >= floor;
export function chooseTileSet(i: number) {
  set({ ...state, tileSet: i });
}
export function chooseLibrary(i: number) {
  set({ ...state, library: i });
}

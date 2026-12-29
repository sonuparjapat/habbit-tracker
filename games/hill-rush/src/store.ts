/**
 * Everything the game remembers: coins, upgrades, vehicles, best distances and settings.
 * Saved ONLY on this phone (AsyncStorage). Nothing is ever sent anywhere.
 * Android backup is switched off in app.json, so uninstalling the game removes all of it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { applyRun, freshMissions, type Mission, type MissionState, type RunStats } from './missions';
import { UPGRADE_MAX, VEHICLES, VEHICLE_KEYS, noLevels, upgradeCost, type Levels, type StageKey, type UpgradeKey, type VehicleKey } from './engine/hill';

export type ControlMode = 'pedals' | 'slide' | 'tilt';
export type Toggle = 'music' | 'sound' | 'vibration' | 'lowFx';
export type Settings = Record<Toggle, boolean> & { controls: ControlMode };
export type Save = {
  coins: number;
  levels: Levels; // permanent upgrade levels
  owned: VehicleKey[];
  vehicle: VehicleKey; // the one selected
  best: Partial<Record<StageKey, number>>; // best distance (m) per stage
  totalMetres: number;
  daily: { last: string | null; streak: number; best: number; score: number }; // score = best metres today
  seenIntro: boolean;
  seenEv: string[]; // road events met so far (new ones come first in a drive)
  races: number; // rival races won
  missions: MissionState;
  settings: Settings;
};

const KEY = 'hillrush_save_v1';
const fresh = (): Save => ({
  coins: 0,
  levels: noLevels(),
  owned: ['jeep'],
  vehicle: 'jeep',
  best: {},
  totalMetres: 0,
  daily: { last: null, streak: 0, best: 0, score: 0 },
  seenIntro: false,
  seenEv: [],
  races: 0,
  missions: freshMissions(),
  settings: { music: true, sound: true, vibration: true, lowFx: false, controls: 'pedals' },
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
        levels: { ...noLevels(), ...saved.levels },
        missions: saved.missions && Array.isArray(saved.missions.slots) && saved.missions.slots.length === 3 ? saved.missions : freshMissions(saved.best),
        seenEv: Array.isArray(saved.seenEv) ? saved.seenEv : [],
        owned: Array.isArray(saved.owned) && saved.owned.includes('jeep') ? saved.owned.filter((v) => VEHICLE_KEYS.includes(v)) : ['jeep'],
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

/** A free drive is over: add the coins, keep the best distance for that stage, and update the missions. */
export function finishRun(stage: StageKey, stats: RunStats, coins: number): Mission[] {
  const best = { ...state.best, [stage]: Math.max(state.best[stage] ?? 0, stats.metres) };
  const m = applyRun(state.missions, stats, best);
  const reward = m.completed.reduce((a, x) => a + x.reward, 0);
  set({ ...state, coins: state.coins + coins + reward, totalMetres: state.totalMetres + stats.metres, best, missions: m.state });
  return m.completed;
}

/** The daily drive is over: keep the streak, the best distance of today, and update the missions. */
export function finishDaily(stats: RunStats, coins: number): Mission[] {
  const today = todayKey();
  const d = state.daily;
  let next = d;
  if (d.last !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const streak = d.last === todayKey(yesterday) ? d.streak + 1 : 1;
    next = { last: today, streak, best: Math.max(d.best, streak), score: stats.metres };
  } else next = { ...d, score: Math.max(d.score, stats.metres) };
  const m = applyRun(state.missions, stats, state.best);
  const reward = m.completed.reduce((a, x) => a + x.reward, 0);
  set({ ...state, coins: state.coins + coins + reward, totalMetres: state.totalMetres + stats.metres, daily: next, missions: m.state });
  return m.completed;
}

/** Buy the next level of a permanent upgrade. Returns false if it can't be bought. */
export function buyUpgrade(key: UpgradeKey): boolean {
  const level = state.levels[key];
  if (level >= UPGRADE_MAX) return false;
  const cost = upgradeCost(level);
  if (state.coins < cost) return false;
  set({ ...state, coins: state.coins - cost, levels: { ...state.levels, [key]: level + 1 } });
  return true;
}

/** Buy a vehicle (or just select one you own). */
export function chooseVehicle(v: VehicleKey): boolean {
  if (!state.owned.includes(v)) {
    const cost = VEHICLES[v].cost;
    if (state.coins < cost) return false;
    set({ ...state, coins: state.coins - cost, owned: [...state.owned, v], vehicle: v });
    return true;
  }
  set({ ...state, vehicle: v });
  return true;
}

/** A road event was met for the first time. */
export const markEventSeen = (key: string) => {
  if (!state.seenEv.includes(key)) set({ ...state, seenEv: [...state.seenEv, key] });
};
export const addRaceWin = () => set({ ...state, races: state.races + 1 });
export const markIntroSeen = () => set({ ...state, seenIntro: true });
export function updateSettings(patch: Partial<Settings>) {
  set({ ...state, settings: { ...state.settings, ...patch } });
}
export function resetProgress() {
  set({ ...fresh(), settings: state.settings });
}

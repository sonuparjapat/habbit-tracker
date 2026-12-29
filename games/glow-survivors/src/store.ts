/**
 * Everything the game remembers: nights cleared, stars, coins, upgrades, bests and settings.
 * Saved ONLY on this phone (AsyncStorage). Nothing is ever sent anywhere.
 * Android backup is switched off in app.json, so uninstalling the game removes all of it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ScreenMode } from './screen';
import { useSyncExternalStore } from 'react';
import { META_MAX, metaCost, noMeta, type Meta } from './engine/glow';

export type ControlMode = 'joystick' | 'buttons' | 'tilt';
export type Toggle = 'music' | 'sound' | 'vibration' | 'lowFx';
export type Settings = Record<Toggle, boolean> & { controls: ControlMode } & { screen: ScreenMode };
export type Save = {
  unlocked: number; // highest night the player may open
  stars: Record<string, number>; // night → best stars (1–3)
  coins: number;
  meta: Meta; // permanent upgrade levels
  bestEndless: number; // seconds
  daily: { last: string | null; streak: number; best: number; score: number }; // score = best kills today
  seenIntro: boolean;
  seenTw: string[]; // night twists already explained (their NEW card shows once)
  glow: number; // the hero's glow colour (index into WORLDS)
  settings: Settings;
};

const KEY = 'glowsurvivors_save_v1';
const fresh = (): Save => ({
  unlocked: 1,
  stars: {},
  coins: 0,
  meta: noMeta(),
  bestEndless: 0,
  daily: { last: null, streak: 0, best: 0, score: 0 },
  seenIntro: false,
  seenTw: [],
  glow: 0,
  settings: { music: true, sound: true, vibration: true, lowFx: false, controls: 'joystick', screen: 'upright' },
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
        meta: { ...noMeta(), ...saved.meta },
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

/** A night was cleared (or just played): save stars and unlock the next night. Coins are added for every run. */
export function finishNight(night: number, stars: number, coins: number) {
  const key = String(night);
  set({
    ...state,
    coins: state.coins + coins,
    unlocked: stars > 0 ? Math.max(state.unlocked, night + 1) : state.unlocked,
    stars: stars > 0 ? { ...state.stars, [key]: Math.max(state.stars[key] ?? 0, stars) } : state.stars,
  });
}

export function finishEndless(seconds: number, coins: number) {
  set({ ...state, coins: state.coins + coins, bestEndless: Math.max(state.bestEndless, Math.floor(seconds)) });
}

/** The daily run is finished (win or lose): keep the streak and the best score of today. */
export function finishDaily(score: number, coins: number) {
  const today = todayKey();
  const d = state.daily;
  let next = d;
  if (d.last !== today) {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const streak = d.last === todayKey(yesterday) ? d.streak + 1 : 1;
    next = { last: today, streak, best: Math.max(d.best, streak), score };
  } else next = { ...d, score: Math.max(d.score, score) };
  set({ ...state, coins: state.coins + coins, daily: next });
}

/** Buy the next level of a permanent upgrade. Returns false if it can't be bought. */
export function buyMeta(key: keyof Meta): boolean {
  const level = state.meta[key];
  if (level >= META_MAX[key]) return false;
  const cost = metaCost(key, level);
  if (state.coins < cost) return false;
  set({ ...state, coins: state.coins - cost, meta: { ...state.meta, [key]: level + 1 } });
  return true;
}

export function markTwistSeen(t: string) {
  if (!state.seenTw.includes(t)) set({ ...state, seenTw: [...state.seenTw, t] });
}
export const markIntroSeen = () => set({ ...state, seenIntro: true });
export function updateSettings(patch: Partial<Settings>) {
  set({ ...state, settings: { ...state.settings, ...patch } });
}
export function resetProgress() {
  set({ ...fresh(), settings: state.settings });
}
export const totalStars = (s: Save) => Object.values(s.stars).reduce((a, b) => a + b, 0);

/** Glow colours: the first is free; clearing world i (night 12·i) earns glow i. */
export const glowOpen = (save: Save, i: number) => i === 0 || save.unlocked > 12 * i;
export function selectGlow(i: number) {
  if (!glowOpen(state, i) || state.glow === i) return false;
  set({ ...state, glow: i });
  return true;
}

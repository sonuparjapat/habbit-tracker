/**
 * Everything the app remembers: your choices, finished workouts, plans, meals and water, and settings.
 * Saved ONLY on this phone (AsyncStorage). Nothing is ever sent anywhere.
 * Android backup is switched off in app.json, so uninstalling the app removes all of it.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';
import { dayKey, type Log } from './engine/progress';
import { GLASSES, type Slot, type Taste } from './engine/food';
import { PLAN_DAYS, type Level, type Tools } from './engine/workouts';

export type Toggle = 'music' | 'sound' | 'vibration' | 'voice';
export type Settings = Record<Toggle, boolean> & { screen: 'upright' | 'sideways'; reminder: string | null };
export type Save = {
  ready: boolean; // the welcome questions are answered
  coached: boolean; // the first guided workout is finished
  trainer: number;
  level: Level;
  tools: Tools;
  goal: number; // workouts a week
  plan: { id: string; done: number[] } | null;
  plansDone: number;
  log: Log[];
  kg: Record<string, number>; // the weight last used for a gym exercise
  liked: string[]; // favourite exercises
  taste: Taste | null;
  food: { day: string; water: number; ate: Slot[]; swaps: Partial<Record<Slot, number>> };
  waterDays: number;
  meals: number;
  breaths: number;
  settings: Settings;
};

const KEY = 'fitoga_save_v1';
const noFood = (day: string): Save['food'] => ({ day, water: 0, ate: [], swaps: {} });
const fresh = (): Save => ({
  ready: false, coached: false, trainer: 0, level: 1, tools: 'none', goal: 3, plan: null, plansDone: 0, log: [], kg: {}, liked: [], taste: null,
  food: noFood(dayKey()), waterDays: 0, meals: 0, breaths: 0,
  settings: { music: true, sound: true, vibration: true, voice: true, screen: 'upright', reminder: null },
});

let state: Save = fresh();
let loaded = false;
const listeners = new Set<() => void>();
function set(next: Save) {
  state = next;
  listeners.forEach((l) => l());
  AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {}); // a failed save must not stop a workout
}

/** Read the saved data once, when the app opens. */
export async function loadSave() {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) {
      const s = JSON.parse(raw) as Partial<Save>, f = fresh();
      const list = <T,>(v: T[] | undefined): T[] => (Array.isArray(v) ? v : []);
      // Merge with defaults, so data from older versions still loads
      state = {
        ...f, ...s,
        log: list(s.log), liked: list(s.liked), kg: { ...s.kg },
        plan: s.plan && typeof s.plan.id === 'string' ? { id: s.plan.id, done: list(s.plan.done) } : null,
        food: { ...f.food, ...s.food, ate: list(s.food?.ate) },
        settings: { ...f.settings, ...s.settings },
      };
    }
  } catch {
    // unreadable data: start fresh rather than crash
  }
  loaded = true;
  listeners.forEach((l) => l());
}
const sub = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
/** Use the saved data in a screen; the screen updates whenever it changes. */
export function useSave(): Save {
  return useSyncExternalStore(sub, () => state, () => state);
}
export const isLoaded = () => loaded;
export const getSave = () => state;

export const update = (patch: Partial<Save>) => set({ ...state, ...patch });
export const updateSettings = (patch: Partial<Settings>) => set({ ...state, settings: { ...state.settings, ...patch } });

/** A workout is finished: write it down, and tick the plan day it belongs to. */
export function finishWorkout(log: Log, planDay?: { id: string; day: number }) {
  let { plan, plansDone } = state;
  if (planDay && plan?.id === planDay.id && !plan.done.includes(planDay.day)) {
    plan = { ...plan, done: [...plan.done, planDay.day] };
    if (plan.done.length === PLAN_DAYS) plansDone++;
  }
  set({ ...state, log: [...state.log, log].slice(-2000), plan, plansDone, coached: state.coached || log.id === 'first' });
}
export const startPlan = (id: string) => set({ ...state, plan: { id, done: [] } });
/** The next plan day to do: the first one that is not finished yet. */
export function nextDay(plan: { done: number[] }): number {
  for (let d = 1; d <= PLAN_DAYS; d++) if (!plan.done.includes(d)) return d;
  return PLAN_DAYS;
}
export function setKg(id: string, kg: number) {
  set({ ...state, kg: { ...state.kg, [id]: Math.max(0, Math.min(300, Math.round(kg * 2) / 2)) } });
}
export function toggleLike(id: string) {
  set({ ...state, liked: state.liked.includes(id) ? state.liked.filter((x) => x !== id) : [...state.liked, id] });
}
/** Today's food page (a new day starts empty). */
export const foodToday = (s: Save) => (s.food.day === dayKey() ? s.food : noFood(dayKey()));
export function drink(by: number) {
  const f = foodToday(state), water = Math.max(0, Math.min(15, f.water + by));
  const days = state.waterDays + (f.water < GLASSES && water >= GLASSES ? 1 : f.water >= GLASSES && water < GLASSES ? -1 : 0);
  set({ ...state, food: { ...f, water }, waterDays: Math.max(0, days) });
}
export function tickMeal(slot: Slot) {
  const f = foodToday(state), on = f.ate.includes(slot);
  set({ ...state, food: { ...f, ate: on ? f.ate.filter((x) => x !== slot) : [...f.ate, slot] }, meals: Math.max(0, state.meals + (on ? -1 : 1)) });
}
export function swapMeal(slot: Slot) {
  const f = foodToday(state);
  set({ ...state, food: { ...f, swaps: { ...f.swaps, [slot]: (f.swaps[slot] ?? 0) + 1 } } });
}
export const resetAll = () => set({ ...fresh(), settings: state.settings });

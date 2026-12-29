/**
 * Sound effects, background music and vibration, each obeying the player's settings.
 * All sounds are made by scripts/make-sounds.mjs (our own, no licences needed).
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';
import { getSave } from './store';

const FILES = {
  tap: require('../assets/sounds/tap.wav'),
  shoot: require('../assets/sounds/shoot.wav'),
  kill: require('../assets/sounds/kill.wav'),
  gem: require('../assets/sounds/gem.wav'),
  hit: require('../assets/sounds/hit.wav'),
  levelup: require('../assets/sounds/levelup.wav'),
  pulse: require('../assets/sounds/pulse.wav'),
  zap: require('../assets/sounds/zap.wav'),
  boss: require('../assets/sounds/boss.wav'),
  win: require('../assets/sounds/win.wav'),
  lose: require('../assets/sounds/lose.wav'),
};
export type Sfx = keyof typeof FILES;

let players: Partial<Record<Sfx, AudioPlayer>> = {};
let music: AudioPlayer | null = null;
const lastPlayed: Partial<Record<Sfx, number>> = {};
// Busy sounds are limited so a crowd does not turn into noise (and does not cost battery)
const MIN_GAP_MS: Partial<Record<Sfx, number>> = { shoot: 180, kill: 70, gem: 60, zap: 150, hit: 150, pulse: 200 };

/** Prepare all sounds once, when the app opens. */
export function initSound() {
  // Respect the phone's silent switch and let other apps' audio keep playing
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
  try {
    players = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, createAudioPlayer(f)])) as typeof players;
    music = createAudioPlayer(require('../assets/sounds/music.wav'));
    music.loop = true;
    music.volume = 0.4;
  } catch {
    // no audio on this device: the game still works silently
  }
}

export function play(name: Sfx) {
  if (!getSave().settings.sound) return;
  const p = players[name];
  if (!p) return;
  const now = Date.now();
  const gap = MIN_GAP_MS[name] ?? 0;
  if (now - (lastPlayed[name] ?? 0) < gap) return;
  lastPlayed[name] = now;
  try {
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {}
}

/** Start or stop the background music to match the setting (and pause it while the app is in the background). */
export function syncMusic(appActive = true) {
  if (!music) return;
  try {
    if (getSave().settings.music && appActive) music.play();
    else music.pause();
  } catch {}
}

export const vibrate = {
  tap() {
    if (getSave().settings.vibration && Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
  },
  hit() {
    if (getSave().settings.vibration && Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
  },
  win() {
    if (getSave().settings.vibration && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  lose() {
    if (getSave().settings.vibration && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  },
};

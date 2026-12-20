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
  lift: require('../assets/sounds/lift.wav'),
  place: require('../assets/sounds/place.wav'),
  clear: require('../assets/sounds/clear.wav'),
  button: require('../assets/sounds/button.wav'),
  bad: require('../assets/sounds/bad.wav'),
  win: require('../assets/sounds/win.wav'),
};
export type Sfx = keyof typeof FILES;

let players: Partial<Record<Sfx, AudioPlayer>> = {};
let music: AudioPlayer | null = null;

/** Prepare all sounds once, when the app opens. */
export function initSound() {
  // Respect the phone's silent switch and let other apps' audio keep playing
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
  try {
    players = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, createAudioPlayer(f)])) as typeof players;
    music = createAudioPlayer(require('../assets/sounds/music.wav'));
    music.loop = true;
    music.volume = 0.45;
  } catch {
    // no audio on this device: the game still works silently
  }
}

export function play(name: Sfx) {
  if (!getSave().settings.sound) return;
  const p = players[name];
  if (!p) return;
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
  bad() {
    if (getSave().settings.vibration && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
  },
  mark() {
    if (getSave().settings.vibration && Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
  win() {
    if (getSave().settings.vibration && Platform.OS !== 'web') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
};

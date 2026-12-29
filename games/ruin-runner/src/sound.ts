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
  jump: require('../assets/sounds/jump.wav'),
  slide: require('../assets/sounds/slide.wav'),
  lane: require('../assets/sounds/lane.wav'),
  turn: require('../assets/sounds/turn.wav'),
  land: require('../assets/sounds/land.wav'),
  coin: require('../assets/sounds/coin.wav'),
  power: require('../assets/sounds/power.wav'),
  wings: require('../assets/sounds/wings.wav'),
  heart: require('../assets/sounds/heart.wav'),
  hit: require('../assets/sounds/hit.wav'),
  fall: require('../assets/sounds/fall.wav'),
  block: require('../assets/sounds/block.wav'),
  spring: require('../assets/sounds/spring.wav'),
  close: require('../assets/sounds/close.wav'),
  orb: require('../assets/sounds/orb.wav'),
  stone: require('../assets/sounds/stone.wav'),
  roar: require('../assets/sounds/roar.wav'),
  win: require('../assets/sounds/win.wav'),
  lose: require('../assets/sounds/lose.wav'),
  star: require('../assets/sounds/star.wav'),
  unlock: require('../assets/sounds/unlock.wav'),
};
export type Sfx = keyof typeof FILES;

let players: Partial<Record<Sfx, AudioPlayer>> = {};
let music: AudioPlayer | null = null;
const lastPlayed: Partial<Record<Sfx, number>> = {};
// Busy sounds are limited so a coin row does not turn into noise
const MIN_GAP_MS: Partial<Record<Sfx, number>> = { coin: 45, land: 120, close: 300, stone: 250 };

/** Prepare all sounds once, when the app opens. */
export function initSound() {
  // Respect the phone's silent switch and let other apps' audio keep playing
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
  try {
    players = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, createAudioPlayer(f)])) as typeof players;
    music = createAudioPlayer(require('../assets/sounds/music.wav'));
    music.loop = true;
    music.volume = 0.38;
  } catch {
    // no audio on this device: the game still works silently
  }
}

export function play(name: Sfx) {
  if (!getSave().settings.sound) return;
  const p = players[name];
  if (!p) return;
  const now = Date.now();
  if (now - (lastPlayed[name] ?? 0) < (MIN_GAP_MS[name] ?? 0)) return;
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

const on = () => getSave().settings.vibration && Platform.OS !== 'web';
export const vibrate = {
  tap() {
    if (on()) Haptics.selectionAsync().catch(() => {});
  },
  soft() {
    if (on()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
  },
  hit() {
    if (on()) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {});
  },
  win() {
    if (on()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  },
  lose() {
    if (on()) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
  },
};

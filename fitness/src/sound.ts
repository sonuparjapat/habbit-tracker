/**
 * Sounds, music, the trainer's voice and vibration, each obeying the settings.
 * Every sound and song is made by scripts/make-sounds.mjs (our own, no licences needed).
 * The voice is the phone's own reading voice. Music from other apps keeps playing next to ours.
 */
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Haptics from 'expo-haptics';
import * as Speech from 'expo-speech';
import { Platform } from 'react-native';
import { getSave } from './store';

const FILES = {
  tap: require('../assets/sounds/tap.wav'),
  go: require('../assets/sounds/go.wav'),
  rep: require('../assets/sounds/rep.wav'),
  count: require('../assets/sounds/count.wav'),
  half: require('../assets/sounds/half.wav'),
  rest: require('../assets/sounds/rest.wav'),
  win: require('../assets/sounds/win.wav'),
  badge: require('../assets/sounds/badge.wav'),
  breath: require('../assets/sounds/breath.wav'),
};
export type Sfx = keyof typeof FILES;
const SONGS = {
  power: require('../assets/sounds/power.wav'),
  groove: require('../assets/sounds/groove.wav'),
  calm: require('../assets/sounds/calm.wav'),
};
export type Song = keyof typeof SONGS;

const LOUD = 0.42;
let players: Partial<Record<Sfx, AudioPlayer>> = {};
let songs: Partial<Record<Song, AudioPlayer>> = {};
let song: Song | null = null;
let inFront = true;
let talking = 0;

/** Prepare all sounds once, when the app opens. */
export function initSound() {
  setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers', shouldPlayInBackground: false }).catch(() => {});
  try {
    players = Object.fromEntries(Object.entries(FILES).map(([k, f]) => [k, createAudioPlayer(f)])) as typeof players;
    songs = Object.fromEntries(Object.entries(SONGS).map(([k, f]) => [k, createAudioPlayer(f)])) as typeof songs;
    for (const s of Object.values(songs)) {
      s.loop = true;
      s.volume = LOUD;
    }
  } catch {
    // no audio on this device: the app still works silently
  }
}
export function play(name: Sfx) {
  const p = players[name];
  if (!p || !getSave().settings.sound) return;
  try {
    p.seekTo(0).catch(() => {});
    p.play();
  } catch {}
}
/** Start or stop the song that should be heard now. */
export function syncMusic(active = inFront) {
  inFront = active;
  for (const [k, p] of Object.entries(songs)) {
    try {
      if (k === song && inFront && getSave().settings.music) p.play();
      else p.pause();
    } catch {}
  }
}
/** Choose the song (null = silence). Only workouts and breathing have music. */
export function playSong(next: Song | null) {
  if (next && next !== song) songs[next]?.seekTo(0).catch(() => {});
  song = next;
  syncMusic();
}
const quiet = (on: boolean) => {
  try {
    if (song && songs[song]) songs[song]!.volume = on ? LOUD * 0.3 : LOUD;
  } catch {}
};
/** The trainer says something; the music goes quieter meanwhile. A new sentence stops the old one. */
export function say(text: string) {
  if (!getSave().settings.voice || !inFront) return;
  const me = ++talking;
  const over = () => {
    if (me === talking) quiet(false);
  };
  try {
    Speech.stop();
    quiet(true);
    Speech.speak(text, { language: 'en-US', rate: 1, onDone: over, onStopped: over, onError: over });
    setTimeout(over, 9000); // some phones never report the end
  } catch {
    over();
  }
}
export function hush() {
  talking++;
  try {
    Speech.stop();
  } catch {}
  quiet(false);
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
};

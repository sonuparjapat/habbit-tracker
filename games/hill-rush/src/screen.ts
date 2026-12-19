import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import * as ScreenOrientation from 'expo-screen-orientation';

/**
 * Which way the game is shown. The PLAYER chooses this with the turn button (or in Settings);
 * the phone's own rotation sensor is ignored, so tilting the phone to steer never spins the screen.
 */
export type ScreenMode = 'upright' | 'sideways';

const { Orientation, OrientationLock } = ScreenOrientation;

/**
 * Lock the screen the way the player chose.
 * Sideways normally allows both sideways directions (camera on the left or on the right).
 * With tilt controls (`oneSide`), it stays on the side the phone is on now, so a strong tilt can't flip it over.
 */
export async function lockScreen(mode: ScreenMode, oneSide = false) {
  if (Platform.OS === 'web') return; // a browser decides for itself
  try {
    if (mode === 'upright') {
      await ScreenOrientation.lockAsync(OrientationLock.PORTRAIT_UP);
      return;
    }
    if (!oneSide) {
      await ScreenOrientation.lockAsync(OrientationLock.LANDSCAPE);
      return;
    }
    const now = await ScreenOrientation.getOrientationAsync();
    await ScreenOrientation.lockAsync(now === Orientation.LANDSCAPE_LEFT ? OrientationLock.LANDSCAPE_LEFT : OrientationLock.LANDSCAPE_RIGHT);
  } catch {
    // some phones refuse a lock: the game still works, it simply follows the phone
  }
}

/** Keeps track of which way the screen is turned right now (for the tilt controls). */
export function useScreenTurn() {
  const turn = useRef<number>(Orientation.PORTRAIT_UP);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    ScreenOrientation.getOrientationAsync()
      .then((o) => {
        turn.current = o;
      })
      .catch(() => {});
    const sub = ScreenOrientation.addOrientationChangeListener((e) => {
      turn.current = e.orientationInfo.orientation;
    });
    return () => sub.remove();
  }, []);
  return turn;
}

/**
 * The tilt sensor measures along the PHONE's edges; this turns that into the SCREEN's directions,
 * so "tilt right" always means the right side of the picture you see, upright or sideways.
 * (LANDSCAPE_RIGHT = the top of the phone points left.)
 */
export function toScreen(x: number, y: number, turn: number) {
  if (turn === Orientation.LANDSCAPE_RIGHT) return { x: -y, y: x };
  if (turn === Orientation.LANDSCAPE_LEFT) return { x: y, y: -x };
  if (turn === Orientation.PORTRAIT_DOWN) return { x: -x, y: -y };
  return { x, y };
}

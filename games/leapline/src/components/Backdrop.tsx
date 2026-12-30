import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { hash, Twinkle } from './scene';

/** Height of the scenery band along the bottom of the home screen (the menus stay above it). */
export const TRACK_H = 64;
const CALM_H = 16;

/**
 * An evening stadium along the bottom of the menus: fans in the stands with camera flashes,
 * and the red running track with its white lanes and a few hurdles (drawn by scripts/make-art.mjs).
 * It stays in a band of its own at the bottom, so it is never behind text or buttons.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const band = home ? TRACK_H : CALM_H;
  // the picture is 2200 × 160: it keeps its shape and is cut off at the right on narrow screens
  const wide = Math.max(w, (TRACK_H * 2200) / 160);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={{ position: 'absolute', left: 0, top: h - band, width: w, height: band, overflow: 'hidden' }}>
        <Image source={require('../../assets/stadium.webp')} style={{ position: 'absolute', left: 0, bottom: 0, width: wide, height: (wide * 160) / 2200 }} />
        {/* cameras flash in the stands */}
        {home ? Array.from({ length: Math.round(w / 70) }, (_, i) => <Twinkle key={i} x={hash(i * 3.1) * w} y={3 + hash(i * 1.7) * 22} size={3.5} color="#FFFFFF" ms={900 + hash(i) * 2200} />) : null}
      </View>
    </View>
  );
}

/** How much room the band takes at the bottom (for screens that need to stay above it). */
export const bandHeight = (home: boolean) => (home ? TRACK_H : CALM_H);

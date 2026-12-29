import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { hash, Twinkle } from './scene';

const HOME_H = 84;
const CALM_H = 26;
const TILE = 520; // the picture repeats sideways
const BAND = require('../../assets/menu-band.webp');

/**
 * Jungle ruins at dusk along the bottom of the menus: stepped temples, broken pillars, palms,
 * torches and fireflies. It stays in a band of its own at the bottom, so it is never behind text or
 * buttons. The picture is made by scripts/make-art.mjs with the same light as the game.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const band = home ? HOME_H : CALM_H;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={{ position: 'absolute', left: 0, top: h - band, width: w, height: band, overflow: 'hidden' }}>
        {Array.from({ length: Math.ceil(w / TILE) }, (_, i) => (
          <Image key={i} source={BAND} fadeDuration={0} style={{ position: 'absolute', left: i * TILE, bottom: 0, width: TILE, height: HOME_H }} />
        ))}
        {home ? Array.from({ length: 9 }, (_, i) => <Twinkle key={`f${i}`} x={hash(i * 3.1) * w} y={6 + hash(i * 1.7) * 40} size={4} color="#FFE48A" ms={900 + hash(i) * 2200} />) : null}
      </View>
    </View>
  );
}
/** How much room the band takes at the bottom (for screens that need to stay above it). */
export const bandHeight = (home: boolean) => (home ? HOME_H : CALM_H);

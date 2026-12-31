import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { hash, Twinkle } from './scene';

const HOME_H = 84;
const CALM_H = 18; // only the edge of the shelf, so that no glass is cut in half
const TILE = 520; // the picture repeats sideways
const BAND = require('../../assets/menu-band.webp');

/**
 * The laboratory shelf along the bottom of the menus: glasses, bubbling flasks, plants and a few cells
 * that peep out. It stays in a band of its own at the bottom, so it is never behind text or buttons.
 * The picture is made by scripts/make-art.mjs with the same light as the game.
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
        {home ? Array.from({ length: 8 }, (_, i) => <Twinkle key={`f${i}`} x={hash(i * 3.1) * w} y={2 + hash(i * 1.7) * 16} size={4} color="#B8FFE6" ms={900 + hash(i) * 2200} />) : null}
      </View>
    </View>
  );
}
/** How much room the band takes at the bottom (for screens that need to stay above it). */
export const bandHeight = (home: boolean) => (home ? HOME_H : CALM_H);

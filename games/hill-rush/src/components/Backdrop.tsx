import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { hash, Twinkle } from './scene';

const HOME_H = 70;
const CALM_H = 24;
const TILE = 560; // the picture repeats sideways
const BAND = require('../../assets/menu-band.webp');

/**
 * Dusk over the hills behind the menus: tiny stars, and a band of moonlit hills with trees and a
 * windmill along the bottom. Hill Rush is always sideways, where the menus fill the screen, so the band
 * stays low and dim and nothing moves behind the buttons. The picture is made by scripts/make-art.mjs.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const band = home ? HOME_H : CALM_H;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: Math.round(w / 26) }, (_, i) => (
        <Twinkle key={i} x={hash(i) * w} y={hash(i * 2.7) * h * 0.6} size={2} color="#FFFFFF" ms={1500 + hash(i * 3.3) * 2400} />
      ))}
      <View style={{ position: 'absolute', left: 0, top: h - band, width: w, height: band, overflow: 'hidden' }}>
        {Array.from({ length: Math.ceil(w / TILE) }, (_, i) => (
          <Image key={i} source={BAND} fadeDuration={0} style={{ position: 'absolute', left: i * TILE, top: 0, width: TILE, height: HOME_H }} />
        ))}
      </View>
    </View>
  );
}

import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { LAND, MOON, PLANET } from '../pictures';
import { Bob, Drift, hash, Twinkle } from './scene';

/**
 * Deep space behind the menus.
 * - Always: tiny twinkling stars and hills with crystals along the bottom.
 * - Home screen held upright only: a ringed planet, a small moon and a shooting star, in the empty
 *   band between the top buttons and the title. Nothing ever moves behind a word or a button.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w && h - insets.top - insets.bottom > 700; // short phones have no empty band there
  const top0 = insets.top + 72;
  const band = h * 0.11;
  const base = Math.min(h * (h > w ? 0.1 : 0.08), 90) * (home ? 1 : 0.7); // lower on game screens
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: Math.round(w / 18) }, (_, i) => (
        <Twinkle key={i} x={hash(i) * w} y={hash(i * 2.7) * h * 0.9} size={hash(i * 5.1) > 0.85 ? 3 : 2} color={i % 7 === 0 ? '#9FF5E8' : '#FFFFFF'} ms={1300 + hash(i * 3.3) * 2600} />
      ))}

      {sky ? (
        <>
          <Bob amp={3} ms={4200} style={{ left: w * 0.05, top: top0 - band * 0.1 }}>
            <Image source={PLANET} style={{ width: 105, height: 77 }} />
          </Bob>
          <Image source={MOON} style={{ position: 'absolute', left: w * 0.8, top: top0 + band * 0.45, width: 26, height: 26 }} />
          <Drift from={-120} to={w + 120} y={top0 + band * 0.3} ms={14000} offset={0.2}>
            <LinearGradient colors={['rgba(255,255,255,0)', '#FFFFFF']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: 78, height: 2, borderRadius: 1, opacity: 0.8, transform: [{ rotate: '10deg' }] }} />
          </Drift>
        </>
      ) : null}

      {/* the land: the picture keeps its shape and is cut off at the sides */}
      <View style={{ position: 'absolute', left: 0, top: h - base, width: w, height: base, overflow: 'hidden' }}>
        <Image source={LAND} style={{ width: Math.max(w, base * 12), height: Math.max(w / 12, base) }} />
      </View>
    </View>
  );
}

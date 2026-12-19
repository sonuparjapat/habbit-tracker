import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Box, hash, Tri, Twinkle } from './scene';

/**
 * Dusk over the hills behind the menus: stars coming out, and rolling hills with pine trees along
 * the bottom. Hill Rush is always sideways, where the menus fill the screen, so nothing moves across
 * the sky: only tiny stars twinkle, and the hills stay low and dim behind the buttons.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const base = Math.min(h * (home ? 0.16 : 0.11), 130);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: Math.round(w / 26) }, (_, i) => (
        <Twinkle key={i} x={hash(i) * w} y={hash(i * 2.7) * h * 0.6} size={2} color="#FFFFFF" ms={1500 + hash(i * 3.3) * 2400} />
      ))}
      <View style={{ position: 'absolute', left: 0, top: h - base, width: w, height: base, overflow: 'hidden' }}>
        {Array.from({ length: Math.ceil(w / 110) + 1 }, (_, i) => (
          <Box key={`f${i}`} x={i * 110 - 60} y={base * 0.25 + hash(i) * base * 0.2} w={220} h={220} r={110} color="#243F86" o={0.7} />
        ))}
        {Array.from({ length: Math.ceil(w / 80) + 1 }, (_, i) =>
          hash(i * 6.1) > 0.45 ? (
            <View key={`t${i}`}>
              <Tri x={i * 80 + 10} y={base * 0.35} w={22} h={base * 0.25} color="#16295C" />
              <Tri x={i * 80 + 13} y={base * 0.25} w={16} h={base * 0.2} color="#16295C" />
            </View>
          ) : null,
        )}
        {Array.from({ length: Math.ceil(w / 90) + 1 }, (_, i) => (
          <Box key={`n${i}`} x={i * 90 - 40} y={base * 0.55 + hash(i * 2.2) * base * 0.15} w={170} h={170} r={85} color="#16295C" />
        ))}
      </View>
    </View>
  );
}

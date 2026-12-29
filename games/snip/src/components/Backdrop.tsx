import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Box, hash, Tri, Twinkle } from './scene';

const HOME_H = 84;
const CALM_H = 26;

const SHEETS = ['#F2496B', '#FFCF4A', '#7CF0CE', '#8FB8FF', '#FF9DE0'];
const DARK = ['#B0244A', '#D99A1C', '#41B895', '#5A84D8', '#D465B4'];

/**
 * The craft table along the bottom of the menus: folded paper hills, little paper boats and
 * sparkles. It stays in a band of its own at the bottom, so it is never behind text or buttons.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const band = home ? HOME_H : CALM_H;
  const floor = home ? 20 : CALM_H - 6;
  const base = band - floor;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={{ position: 'absolute', left: 0, top: h - band, width: w, height: band, overflow: 'hidden' }}>
        {home ? (
          <>
            {Array.from({ length: Math.ceil(w / 62) + 1 }, (_, i) => {
              const s = 34 + hash(i) * 26, x = i * 62 - 20;
              return i % 4 === 2 ? (
                <View key={i}>
                  <Tri x={x + 8} y={base - 34} w={26} h={22} color={SHEETS[(i + 1) % 5]} />
                  <Tri x={x - 4} y={base - 14} w={50} h={14} down color={SHEETS[i % 5]} />
                </View>
              ) : (
                <View key={i}>
                  <Tri x={x} y={base - s} w={s * 1.5} h={s} color={SHEETS[i % 5]} />
                  <Tri x={x + s * 0.5} y={base - s * 0.66} w={s} h={s * 0.66} color={DARK[i % 5]} />
                </View>
              );
            })}
            {Array.from({ length: 8 }, (_, i) => (
              <Twinkle key={`f${i}`} x={hash(i * 3.1) * w} y={2 + hash(i * 1.7) * 16} size={4} color="#FFE48A" ms={900 + hash(i) * 2200} />
            ))}
          </>
        ) : null}
        <Box x={0} y={base} w={w} h={floor} color="#8A5534" />
        <Box x={0} y={base} w={w} h={4} color="#B87A4E" />
      </View>
    </View>
  );
}
/** How much room the band takes at the bottom (for screens that need to stay above it). */
export const bandHeight = (home: boolean) => (home ? HOME_H : CALM_H);

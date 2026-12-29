import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Box, hash, Tri, Twinkle } from './scene';

const HOME_H = 84;
const CALM_H = 26;

/**
 * Jungle ruins at dusk along the bottom of the menus: stepped temples, broken pillars, palms and
 * fireflies. It stays in a band of its own at the bottom, so it is never behind text or buttons.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const band = home ? HOME_H : CALM_H;
  const floor = home ? 20 : CALM_H - 6;
  const base = band - floor;
  const temple = (x: number, s: number, key: number) => (
    <View key={key}>
      {[0, 1, 2, 3].map((q) => (
        <Box key={q} x={x + q * 9 * s} y={base - (q + 1) * 12 * s} w={(90 - q * 18) * s} h={12 * s + 1} color={q % 2 ? '#1D5A50' : '#1A5048'} />
      ))}
      <Box x={x + 38 * s} y={base - 17 * s} w={14 * s} h={17 * s} r={3} color="#FFB648" o={0.9} />
    </View>
  );
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={{ position: 'absolute', left: 0, top: h - band, width: w, height: band, overflow: 'hidden' }}>
        {home ? (
          <>
            {Array.from({ length: Math.ceil(w / 260) }, (_, i) => temple(30 + i * 260, i % 2 ? 0.8 : 1.15, i))}
            {Array.from({ length: Math.ceil(w / 130) }, (_, i) => {
              const x = 150 + i * 130 + hash(i) * 40;
              const ht = 22 + hash(i * 3) * 22;
              return (
                <View key={`p${i}`}>
                  {i % 2 ? (
                    <>
                      <Box x={x} y={base - ht} w={5} h={ht} color="#5B4227" />
                      <Tri x={x - 18} y={base - ht - 8} w={24} h={10} color="#2C8A55" />
                      <Tri x={x - 1} y={base - ht - 8} w={24} h={10} color="#37A066" />
                      <Tri x={x - 8} y={base - ht - 16} w={20} h={14} color="#2C8A55" />
                    </>
                  ) : (
                    <>
                      <Box x={x} y={base - ht} w={12} h={ht} color="#6F8C7C" />
                      <Box x={x - 3} y={base - ht - 4} w={18} h={5} r={2} color="#8AA796" />
                    </>
                  )}
                </View>
              );
            })}
            {Array.from({ length: 9 }, (_, i) => (
              <Twinkle key={`f${i}`} x={hash(i * 3.1) * w} y={6 + hash(i * 1.7) * 40} size={4} color="#FFE48A" ms={900 + hash(i) * 2200} />
            ))}
          </>
        ) : null}
        <Box x={0} y={base} w={w} h={floor} color="#B59C6C" />
        {Array.from({ length: Math.ceil(w / 46) }, (_, i) => (
          <Box key={`t${i}`} x={i * 46} y={base} w={44} h={floor * 0.55} r={2} color={i % 2 ? '#C7AF7E' : '#BFA674'} />
        ))}
        <Box x={0} y={base} w={w} h={3} color="#5BA35A" />
      </View>
    </View>
  );
}
/** How much room the band takes at the bottom (for screens that need to stay above it). */
export const bandHeight = (home: boolean) => (home ? HOME_H : CALM_H);

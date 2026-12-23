import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { Box, hash, Twinkle } from './scene';

/** Height of the scenery band along the bottom of the home screen (the menus stay above it). */
export const TRACK_H = 64;
const CALM_H = 22;

/**
 * An evening stadium along the bottom of the menus: fans in the stands with camera flashes,
 * floodlights, and the red running track with its white lanes and a few hurdles. It stays in a band
 * of its own at the bottom, so it is never behind text or buttons.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const band = home ? TRACK_H : CALM_H;
  const track = home ? 26 : CALM_H;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={{ position: 'absolute', left: 0, top: h - band, width: w, height: band, overflow: 'hidden' }}>
        {home ? (
          <>
            {/* the stands, full of fans, with a few camera flashes */}
            <Box x={0} y={0} w={w} h={band - track} color="#16245C" />
            {Array.from({ length: Math.round(w / 9) }, (_, i) => (
              <Box key={i} x={i * 9 + hash(i) * 4} y={6 + (i % 3) * 9} w={5} h={5} r={3} color={['#FF5A3C', '#FFD23F', '#4FA8FF', '#F4F6FF'][i % 4]} o={0.35} />
            ))}
            {Array.from({ length: Math.round(w / 70) }, (_, i) => (
              <Twinkle key={`f${i}`} x={hash(i * 3.1) * w} y={4 + hash(i * 1.7) * 22} size={4} color="#FFFFFF" ms={900 + hash(i) * 2200} />
            ))}
            <Box x={0} y={band - track - 4} w={w} h={4} color="#0C1640" />
          </>
        ) : null}
        {/* the running track */}
        <Box x={0} y={band - track} w={w} h={track} color="#C8402C" />
        <Box x={0} y={band - track} w={w} h={3} color="#E8604A" />
        {[0.45, 0.8].map((f) => (
          <Box key={f} x={0} y={band - track + track * f} w={w} h={2} color="#F4EDE6" o={0.7} />
        ))}
        {home
          ? Array.from({ length: Math.max(2, Math.round(w / 260)) }, (_, i) => (
              <View key={`h${i}`}>
                <Box x={120 + i * 260} y={band - track - 14} w={3} h={16} color="#C9CED8" />
                <Box x={112 + i * 260} y={band - track - 18} w={19} h={6} r={2} color="#FFFFFF" />
                <Box x={112 + i * 260} y={band - track - 16} w={19} h={2.5} color="#FF3B3B" />
              </View>
            ))
          : null}
      </View>
    </View>
  );
}

/** How much room the band takes at the bottom (for screens that need to stay above it). */
export const bandHeight = (home: boolean) => (home ? TRACK_H : CALM_H);

import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Box, Drift, hash, Twinkle } from './scene';

/**
 * Deep space behind the menus.
 * - Always: tiny twinkling stars and dark hills along the bottom.
 * - Home screen held upright only: a ringed planet, a small moon and a shooting star, in the empty
 *   band between the top buttons and the title. Nothing ever moves behind a word or a button.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w;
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
          <View style={{ position: 'absolute', left: w * 0.1, top: top0 + band * 0.1, opacity: 0.55 }}>
            <Box x={0} y={0} w={46} h={46} r={23} color="#5B3FD0" />
            <Box x={7} y={9} w={17} h={9} r={4.5} color="#8A6CFF" />
            <View style={{ position: 'absolute', left: -12, top: 18, width: 70, height: 11, borderRadius: 35, borderWidth: 2.5, borderColor: '#C8B8FF', transform: [{ rotate: '-14deg' }] }} />
          </View>
          <Box x={w * 0.8} y={top0 + band * 0.55} w={16} h={16} r={8} color="#2DD4BF" o={0.35} />
          <Drift from={-120} to={w + 120} y={top0 + band * 0.3} ms={14000} offset={0.2}>
            <View style={{ width: 64, height: 2, borderRadius: 1, backgroundColor: '#FFFFFF', opacity: 0.55, transform: [{ rotate: '10deg' }] }} />
          </Drift>
        </>
      ) : null}

      {/* dark hills */}
      <View style={{ position: 'absolute', left: 0, top: h - base, width: w, height: base, overflow: 'hidden' }}>
        {Array.from({ length: Math.ceil(w / 90) + 1 }, (_, i) => (
          <Box key={i} x={i * 90 - 40} y={base * 0.3 + hash(i) * base * 0.3} w={150} h={150} r={75} color="#130F36" />
        ))}
      </View>
    </View>
  );
}

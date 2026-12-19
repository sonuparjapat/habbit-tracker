import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FONT } from '../theme';
import { Bob, Box, Drift, hash } from './scene';

/**
 * A quiet library.
 * - Always: rows of book spines on low shelves along the bottom, in soft colours.
 * - Home screen held upright only: letters floating gently across the empty band between the top
 *   buttons and the title, and a hanging lamp. Nothing ever moves behind a tile, a word or a button.
 */
const SPINES = ['#6C3FD1', '#E8A33D', '#1F9D6B', '#D64545', '#3A86FF', '#8A5A2B', '#C77DFF'];

export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w;
  const top0 = insets.top + 72;
  const band = h * 0.11;
  const shelf = Math.min(h * (h > w ? 0.1 : 0.08), 80) * (home ? 1 : 0.7);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sky ? (
        <>
          {/* a hanging lamp */}
          <Box x={w * 0.8} y={0} w={2} h={top0 + 6} color="#6E6284" o={0.35} />
          <Bob amp={2} ms={3600} style={{ left: w * 0.8 - 16, top: top0 + 4 }}>
            <View style={{ width: 34, height: 18, borderTopLeftRadius: 17, borderTopRightRadius: 17, backgroundColor: '#6C3FD1', opacity: 0.55 }} />
            <Box x={9} y={16} w={16} h={10} r={8} color="#FFD27A" o={0.8} />
          </Bob>
          {/* letters drifting by */}
          {['A', 'Q', 'R', 'E', 'Z'].map((ch, i) => (
            <Drift key={ch} from={-30} to={w + 30} y={top0 + band * (0.1 + (i % 3) * 0.28)} ms={30000 + i * 6000} offset={i * 0.21}>
              <Bob amp={4} ms={2400 + i * 300} style={{ left: 0, top: 0 }}>
                <View style={{ width: 26, height: 26, borderRadius: 6, backgroundColor: '#FFF6E0', borderWidth: 1.5, borderColor: '#D9BE86', alignItems: 'center', justifyContent: 'center', opacity: 0.7, transform: [{ rotate: `${(i % 2 ? 1 : -1) * 12}deg` }] }}>
                  <Text style={{ fontFamily: FONT.bold, fontSize: 14, color: '#3A2A12' }}>{ch}</Text>
                </View>
              </Bob>
            </Drift>
          ))}
        </>
      ) : null}

      {/* book shelves */}
      <View style={{ position: 'absolute', left: 0, top: h - shelf, width: w, height: shelf, opacity: home ? 0.28 : 0.18 }}>
        {Array.from({ length: Math.ceil(w / 13) + 1 }, (_, i) => {
          const tall = shelf * (0.55 + hash(i) * 0.35);
          return <Box key={i} x={i * 13} y={shelf - tall - 4} w={11} h={tall} r={2} color={SPINES[Math.floor(hash(i * 3.3) * SPINES.length)]} />;
        })}
        <Box x={0} y={shelf - 5} w={w} h={5} color="#8A5A2B" />
      </View>
    </View>
  );
}

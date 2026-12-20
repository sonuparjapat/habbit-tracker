import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LABS, type LabTheme } from '../theme';
import { Bob, Box, Drift, hash, Tri, Twinkle } from './scene';

/**
 * A night sky over old glowing ruins.
 * - Always: tiny twinkling stars, and mountains with broken arches along the bottom.
 * - Home screen held upright only: the moon and drifting fireflies, in the empty band between the
 *   top buttons and the title. Nothing ever moves behind the grid, a word or a button.
 */
export function Backdrop({ home, lab = LABS[0] }: { home: boolean; lab?: LabTheme }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w;
  const top0 = insets.top + 72;
  const band = h * 0.11;
  const base = Math.min(h * (h > w ? 0.12 : 0.09), 110) * (home ? 1 : 0.7); // lower on game screens
  const s = base / 110;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: Math.round(w / 24) }, (_, i) => (
        <Twinkle key={i} x={hash(i) * w} y={hash(i * 2.7) * h * 0.85} size={hash(i * 5.1) > 0.8 ? 3 : 2} color="#FFFFFF" ms={1400 + hash(i * 3.3) * 2400} />
      ))}

      {sky ? (
        <>
          <Box x={w * 0.74} y={top0} w={54} h={54} r={27} color="#B9A8FF" o={0.15} />
          <Box x={w * 0.74 + 11} y={top0 + 11} w={32} h={32} r={16} color="#EDE8FF" o={0.75} />
          <Box x={w * 0.74 + 20} y={top0 + 19} w={7} h={7} r={3.5} color="#CFC6F5" o={0.9} />
          {[0, 1, 2].map((i) => (
            <Drift key={i} from={-20} to={w + 20} y={top0 + band * (0.3 + i * 0.22)} ms={40000 + i * 9000} offset={i * 0.33}>
              <Bob amp={6} ms={2000 + i * 500} style={{ left: 0, top: 0 }}>
                <Box x={0} y={0} w={5} h={5} r={2.5} color="#FFE27A" o={0.8} />
              </Bob>
            </Drift>
          ))}
        </>
      ) : null}

      {/* mountains and ruined arches */}
      <View style={{ position: 'absolute', left: 0, top: h - base, width: w, height: base }}>
        {Array.from({ length: Math.ceil(w / 120) + 1 }, (_, i) => (
          <Tri key={`m${i}`} x={i * 120 - 40} y={base - (60 + hash(i) * 30) * s} w={200} h={(60 + hash(i) * 30) * s} color={lab.edge} />
        ))}
        {Array.from({ length: Math.ceil(w / 150) }, (_, i) => {
          const x = i * 150 + 40 + hash(i * 3.1) * 40;
          return (
            <View key={`a${i}`} style={{ opacity: 0.85 }}>
              <Box x={x} y={base - 48 * s} w={10 * s} h={48 * s} color={lab.floor} />
              <Box x={x + 34 * s} y={base - 48 * s} w={10 * s} h={48 * s} color={lab.floor} />
              <Box x={x - 2 * s} y={base - 58 * s} w={48 * s} h={12 * s} r={4} color={lab.floor} />
              <Box x={x + 17 * s} y={base - 54 * s} w={10 * s} h={4 * s} r={2} color={lab.glow} o={0.9} />
            </View>
          );
        })}
      </View>
    </View>
  );
}

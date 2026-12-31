import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MOON, RUINS_ART } from '../pictures';
import { LABS, type LabTheme } from '../theme';
import { Bob, Box, Drift, hash, Twinkle } from './scene';

/**
 * A night sky over old glowing ruins.
 * - Always: tiny twinkling stars, and hills with broken arches and old lamps along the bottom.
 * - Home screen held upright only: the moon and drifting fireflies, in the empty band between the
 *   top buttons and the title. Nothing ever moves behind the grid, a word or a button.
 */
export function Backdrop({ home, lab = LABS[0] }: { home: boolean; lab?: LabTheme }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w;
  const top0 = insets.top + 72;
  const band = h * 0.11;
  const wide = w > h;
  // held sideways the whole picture is shown (never cut through the middle), and faint behind a game
  const base = wide ? w / 6.92 : Math.max(w / 6.92, Math.min(h * 0.17, 150) * (home ? 1 : 0.7));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {Array.from({ length: Math.round(w / 24) }, (_, i) => (
        <Twinkle key={i} x={hash(i) * w} y={hash(i * 2.7) * h * 0.85} size={hash(i * 5.1) > 0.8 ? 3 : 2} color="#FFFFFF" ms={1400 + hash(i * 3.3) * 2400} />
      ))}

      {sky ? (
        <>
          <Image source={MOON} style={{ position: 'absolute', left: w * 0.72, top: top0 - 12, width: 84, height: 84 }} />
          {[0, 1, 2].map((i) => (
            <Drift key={i} from={-20} to={w + 20} y={top0 + band * (0.3 + i * 0.22)} ms={40000 + i * 9000} offset={i * 0.33}>
              <Bob amp={6} ms={2000 + i * 500} style={{ left: 0, top: 0 }}>
                <Box x={0} y={0} w={5} h={5} r={2.5} color="#FFE27A" o={0.8} />
              </Bob>
            </Drift>
          ))}
        </>
      ) : null}

      {/* hills and ruined arches: the picture keeps its shape and is cut off at the sides */}
      <View style={{ position: 'absolute', left: 0, top: h - base, width: w, height: base, opacity: wide && !home ? 0.45 : 1, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
        <Image source={RUINS_ART[Math.max(0, LABS.indexOf(lab))]} style={{ width: Math.max(w, base * 6.92), height: Math.max(w / 6.92, base) }} />
      </View>
    </View>
  );
}

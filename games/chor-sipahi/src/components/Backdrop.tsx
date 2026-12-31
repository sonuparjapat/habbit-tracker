import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GARLAND_ART, KITE_ART, VILLAGE_ART } from '../pictures';
import { Bird, Drift, Sway } from './scene';

/**
 * A village evening behind the table.
 * - Always: a royal fort, huts and mango trees along the bottom.
 * - Home screen held upright only: kites, birds and a marigold garland, in the empty band between the top
 *   buttons and the title. Nothing ever moves behind a chit, a word or a button.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w && h > 740; // lower phones need the room for the title
  const top0 = insets.top + 72;
  const band = h * 0.11;
  const wide = w > h;
  // held sideways the whole picture is shown (never cut through the middle), and faint behind a game
  const base = wide ? w / 4.29 : home ? Math.min(h * 0.24, 220) : Math.max(w / 4.29, Math.min(h * 0.1, 80));
  const garland = Math.max(w, 420);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sky ? (
        <>
          {[0, 1].map((i) => (
            <Sway key={i} deg={7} ms={2600 + i * 700} style={{ left: w * (0.05 + i * 0.77), top: top0 + 44 + band * (i % 2) * 0.3, width: band * 0.5, height: band * 0.92, transformOrigin: 'bottom' }}>
              <Image source={KITE_ART[i]} style={{ width: band * 0.5, height: band * 0.92 }} />
            </Sway>
          ))}
          {[0, 1].map((i) => (
            <Drift key={`b${i}`} from={w + 40} to={-40} y={top0 + band * (0.3 + i * 0.2)} ms={30000 + i * 7000} offset={i * 0.5}>
              <Bird color="#7A4A2A" size={8} />
            </Drift>
          ))}
          <Sway deg={0.6} ms={4800} style={{ left: (w - garland) / 2, top: insets.top + 58, width: garland, height: garland * 0.144, transformOrigin: 'top' }}>
            <Image source={GARLAND_ART} style={{ width: garland, height: garland * 0.144 }} />
          </Sway>
        </>
      ) : null}

      {/* the fort and the village: the picture keeps its shape and is cut off at the sides */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: base, opacity: wide && !home ? 0.32 : 1, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
        <Image source={VILLAGE_ART} style={{ width: Math.max(w, base * 4.29), height: Math.max(w / 4.29, base) }} />
      </View>
    </View>
  );
}

import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BALLOON_ART, CLOUD_ART, VIEW_ART } from '../pictures';
import { Bird, Bob, Drift } from './scene';

/**
 * An open sky behind the rooms.
 * - Always: the view of the chosen room along the bottom (toy town, ice, candy, columns or a moon base).
 * - Home screen held upright only: clouds, a hot-air balloon and birds, in the empty band between
 *   the top buttons and the title. Nothing ever moves behind the room, a word or a button.
 */
export function Backdrop({ home, room = 0 }: { home: boolean; room?: number }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w && h > 740; // lower phones need the room for the title
  const top0 = insets.top + 72;
  const wide = w > h;
  // held sideways the whole picture is shown (never cut through the middle), and faint behind a game
  const groundH = wide ? w / 4.29 : home ? Math.min(h * 0.2, 190) : Math.max(w / 4.29, Math.min(h * 0.12, 90));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sky ? (
        <>
          {[0, 1].map((i) => (
            <Drift key={i} from={-140} to={w + 40} y={top0 - 6 + i * 14} ms={60000 + i * 15000} offset={i * 0.45}>
              <Image source={CLOUD_ART} style={{ width: 84 + i * 12, height: 42 + i * 6 }} />
            </Drift>
          ))}
          <Drift from={w + 30} to={-60} y={top0 - 6} ms={90000} offset={0.6}>
            <Bob amp={5} ms={4200} style={{ left: 0, top: 0 }}>
              <Image source={BALLOON_ART} style={{ width: 46, height: 76 }} />
            </Bob>
          </Drift>
          {[0, 1].map((i) => (
            <Drift key={`b${i}`} from={-40} to={w + 40} y={top0 + 8 + i * 22} ms={28000 + i * 6000} offset={i * 0.5}>
              <Bird color="#4A6A8A" size={8} />
            </Drift>
          ))}
        </>
      ) : null}

      {/* what stands outside this room: the picture keeps its shape and is cut off at the sides */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: groundH, opacity: wide && !home ? 0.32 : 1, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
        <Image source={VIEW_ART[room] ?? VIEW_ART[0]} style={{ width: Math.max(w, groundH * 4.29), height: Math.max(w / 4.29, groundH) }} />
      </View>
    </View>
  );
}

import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LAMP_ART, ROOM_ART } from '../pictures';
import { VALUE } from '../engine/lexicon';
import { useSave } from '../store';
import { Bob, Drift } from './scene';
import { Tile } from './Tile';

/**
 * A quiet library.
 * - Always: the painted library room you chose, along the bottom.
 * - Home screen held upright only: letters floating gently across the empty band between the top
 *   buttons and the title, and a hanging lamp. Nothing ever moves behind a tile, a word or a button.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const room = useSave().library;
  const sky = home && h > w && h > 740; // lower phones need the room for the title
  const top0 = insets.top + 72;
  const band = h * 0.11;
  const wide = w > h;
  // held sideways the whole picture is shown (never cut through the middle), and faint behind a game
  const roomH = wide ? w / 4.29 : home ? Math.min(h * 0.2, 190) : Math.max(w / 4.29, Math.min(h * 0.11, 84));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sky ? (
        <>
          {/* a hanging lamp */}
          <Bob amp={2} ms={3600} style={{ left: w * 0.8 - 40, top: top0 - 12 }}>
            <Image source={LAMP_ART} style={{ width: 80, height: 85 }} />
          </Bob>
          {/* letters drifting by */}
          {['a', 'q', 'r', 'e', 'z'].map((ch, i) => (
            <Drift key={ch} from={-30} to={w + 30} y={top0 + band * (0.1 + (i % 3) * 0.28)} ms={30000 + i * 6000} offset={i * 0.21}>
              <Bob amp={4} ms={2400 + i * 300} style={{ left: 0, top: 0 }}>
                <View style={{ transform: [{ rotate: `${(i % 2 ? 1 : -1) * 12}deg` }] }}>
                  <Tile ch={ch} value={VALUE[ch]} size={28} />
                </View>
              </Bob>
            </Drift>
          ))}
        </>
      ) : null}

      {/* the room: the picture keeps its shape and is cut off at the sides */}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: roomH, opacity: wide && !home ? 0.32 : 1, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
        <Image source={ROOM_ART[room] ?? ROOM_ART[0]} style={{ width: Math.max(w, roomH * 4.29), height: Math.max(w / 4.29, roomH) }} />
      </View>
    </View>
  );
}

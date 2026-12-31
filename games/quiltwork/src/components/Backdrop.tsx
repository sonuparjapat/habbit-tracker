import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LOOSE_ART, PIC } from '../pictures';
import { Bob, Drift, Sway } from './scene';

/**
 * A cosy sewing room.
 * - Always: a painted shelf along the bottom with a sewing machine, fabric rolls, thread and buttons.
 * - Home screen held upright only: fabric bunting swaying under the top buttons and a few sewing buttons
 *   drifting in the empty band above the title. Nothing ever moves behind the hoop, text or a button.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w;
  const top0 = insets.top + 70; // below the top buttons
  const band = h * 0.09;
  const shelfH = shelfHeight(w, h, home);
  const picH = Math.max(w / 6, shelfH * 1.12); // only the tallest rolls reach the top of the picture
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sky ? (
        <>
          {/* bunting: a string with little fabric flags */}
          <Sway deg={1} ms={4200} style={{ left: 0, top: top0 - 4, width: w, height: w * 0.0764 }}>
            <Image source={PIC.flags} style={{ width: w, height: w * 0.0764 }} />
          </Sway>
          {[0, 1, 2].map((i) => (
            <Drift key={i} from={-30} to={w + 30} y={top0 + 30 + band * (0.15 + i * 0.3)} ms={26000 + i * 7000} offset={i * 0.37}>
              <Bob amp={4} ms={2200 + i * 500} style={{ left: 0, top: 0 }}>
                <Image source={LOOSE_ART[i]} style={{ width: 20 + i * 3, height: 20 + i * 3 }} />
              </Bob>
            </Drift>
          ))}
        </>
      ) : null}

      {/* the shelf along the bottom: the picture keeps its shape and is cut off at the sides */}
      {shelfH > 0 ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: picH, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
          <Image source={PIC.shelf} style={{ width: picH * 6, height: picH }} />
        </View>
      ) : null}
    </View>
  );
}

/** Height of the shelf along the bottom. Game screens keep this strip free, so the shelf never sits behind the tray. */
export function shelfHeight(w: number, h: number, home: boolean) {
  if (!home && w > h) return 0; // sideways game screens use every pixel of height
  return Math.round(Math.min(h * (h > w ? 0.1 : 0.12), 90) * (home ? 1 : 0.6));
}

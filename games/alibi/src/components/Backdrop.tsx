import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DESK_ART, PIC } from '../pictures';
import { useSave } from '../store';
import { Bird, Cloud, Drift, Twinkle } from './scene';

/**
 * Where the detective works.
 * - Home screen: the old town at dusk along the bottom. Held upright there is also a moon, birds and a cloud
 *   in the empty band between the top buttons and the title.
 * - Every other screen: the chosen desk along the bottom, faint, so it never disturbs a clue, the grid or a button.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const save = useSave();
  const sky = home && h > w && h > 740;
  const top0 = insets.top + 72; // below the top buttons
  const band = h * 0.1; // above the title
  // never lower than the picture is on a screen this wide, so it is never cut through the middle
  const picH = Math.max(w / 4.29, Math.min(h * 0.17, 150));
  const deskH = Math.max(w / 7.5, Math.min(h * 0.13, 100));
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sky ? (
        <>
          <Image source={PIC.moon} style={{ position: 'absolute', left: w * 0.74, top: top0 - 14, width: 84, height: 84 }} />
          <Twinkle x={w * 0.14} y={top0 + band * 0.1} size={4} color="#C9A54A" />
          <Twinkle x={w * 0.6} y={top0 + band * 0.45} size={3} color="#C9A54A" ms={2300} />
          <Drift from={-90} to={w + 90} y={top0 + band * 0.45} ms={52000} offset={0.3}>
            <Cloud size={34} color="#FFFFFF" opacity={0.7} />
          </Drift>
          {[0, 1].map((i) => (
            <Drift key={i} from={-40} to={w + 40} y={top0 + band * (0.25 + i * 0.3)} ms={24000 + i * 6000} offset={i * 0.5}>
              <Bird color="#5A5F78" size={7 + i * 2} />
            </Drift>
          ))}
        </>
      ) : null}
      {/* the picture keeps its shape and is cut off at the sides */}
      <View style={[styles.floor, { height: home ? picH : deskH, opacity: home ? 0.8 : 0.5 }]}>
        {home ? (
          <Image source={PIC.town} style={{ width: picH * 4.29, height: picH }} />
        ) : (
          <Image source={DESK_ART[save.desk] ?? DESK_ART[0]} style={{ width: deskH * 7.5, height: deskH }} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  floor: { position: 'absolute', left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' },
});

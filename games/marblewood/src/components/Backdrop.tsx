import { Image, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FOREST_ART, LEAF_ART } from '../pictures';
import { Bird, Drift, Sway } from './scene';

/**
 * A wood at the edge of a cabin.
 * - Always: a painted forest with a log cabin along the bottom. Screens keep that strip free.
 * - Home screen held upright only: birds and falling leaves in the empty band under the top buttons.
 *   Nothing ever moves behind the maze, text or a button.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w;
  const top0 = insets.top + 70;
  const band = h * 0.09;
  const gh = groundHeight(w, h, home);
  const picH = Math.max(w / 4.29, gh * 1.7); // the trees fill the lower part of the picture
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sky ? (
        <>
          {[0, 1].map((i) => (
            <Drift key={`b${i}`} from={-40} to={w + 40} y={top0 + band * (0.1 + i * 0.35)} ms={23000 + i * 7000} offset={i * 0.5}>
              <Bird color="#6B5A45" size={7 + i * 2} />
            </Drift>
          ))}
          {[0, 1, 2].map((i) => (
            <Drift key={`l${i}`} from={-20} to={w + 20} y={top0 + band * (0.3 + i * 0.25)} ms={30000 + i * 9000} offset={0.2 + i * 0.3}>
              <Sway deg={30} ms={1800 + i * 300} style={{ left: 0, top: 0 }}>
                <Image source={LEAF_ART[i]} style={{ width: 20, height: 20 }} />
              </Sway>
            </Drift>
          ))}
        </>
      ) : null}
      {gh > 0 ? (
        <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: picH, alignItems: 'center', justifyContent: 'flex-end', overflow: 'hidden' }}>
          <Image source={FOREST_ART} style={{ width: picH * 4.29, height: picH }} />
        </View>
      ) : null}
    </View>
  );
}

/** Height of the forest strip along the bottom. Screens keep it free, so trees never sit behind buttons. */
export function groundHeight(w: number, h: number, home: boolean) {
  if (!home && w > h) return 0; // sideways game screens use every pixel of height
  return Math.round(Math.min(h * (h > w ? 0.1 : 0.12), 90) * (home ? 1 : 0.6));
}

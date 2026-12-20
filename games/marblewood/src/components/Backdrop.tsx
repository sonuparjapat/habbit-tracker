import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bird, Box, Drift, hash, Sway, Tri } from './scene';

/**
 * A wood at the edge of a cabin.
 * - Always: pine trees and mushrooms along the bottom (faint behind other screens). Screens keep that strip free.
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
  const pine = '#3E6B4A';
  const step = 40;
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
                <View style={{ width: 12, height: 7, borderTopLeftRadius: 8, borderBottomRightRadius: 8, backgroundColor: ['#D9822B', '#B8432F', '#C9A227'][i], opacity: 0.85 }} />
              </Sway>
            </Drift>
          ))}
        </>
      ) : null}
      {gh > 0 ? (
        <View style={{ position: 'absolute', left: 0, top: h - gh, width: w, height: gh, opacity: home ? 0.35 : 0.2 }}>
          <Box x={0} y={gh - 6} w={w} h={6} color="#6B4A2A" />
          {Array.from({ length: Math.ceil(w / step) + 1 }, (_, i) => {
            const x = i * step + hash(i) * 10 - 5;
            const th = gh * (0.55 + hash(i * 2.3) * 0.4);
            if (i % 5 === 2) {
              // a mushroom
              return (
                <View key={i}>
                  <Box x={x + 14} y={gh - 6 - 12} w={6} h={12} color="#EFE3CC" />
                  <Box x={x + 8} y={gh - 6 - 20} w={18} h={10} r={9} color="#B8432F" />
                </View>
              );
            }
            return (
              <View key={i}>
                <Box x={x + 15} y={gh - 6 - th * 0.2} w={5} h={th * 0.2} color="#5A3E22" />
                <Tri x={x} y={gh - 6 - th} w={36} h={th * 0.55} color={pine} />
                <Tri x={x + 3} y={gh - 6 - th * 0.68} w={30} h={th * 0.5} color={pine} />
              </View>
            );
          })}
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

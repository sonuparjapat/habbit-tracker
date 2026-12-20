import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bird, Box, Drift, hash, Tri } from './scene';

/**
 * A sunny city.
 * - Always: a row of buildings with lit windows along the bottom (faint behind other screens). Screens keep that strip free.
 * - Home screen held upright only: clouds and a little plane in the empty band under the top buttons.
 *   Nothing ever moves behind the car park, text or a button.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w;
  const top0 = insets.top + 70;
  const band = h * 0.09;
  const gh = groundHeight(w, h, home);
  const step = 34;
  const towers = ['#7C93AA', '#93A7B9', '#6E8499', '#A3B3C2'];
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sky ? (
        <>
          {[0, 1, 2].map((i) => (
            <Drift key={`c${i}`} from={-90} to={w + 90} y={top0 + band * (0.05 + i * 0.3)} ms={40000 + i * 11000} offset={i * 0.37}>
              <View style={{ width: 70 - i * 12, height: 20 - i * 3, borderRadius: 14, backgroundColor: '#FFFFFF', opacity: 0.85 }} />
              <View style={{ position: 'absolute', left: 14, top: -9, width: 30 - i * 4, height: 22 - i * 3, borderRadius: 14, backgroundColor: '#FFFFFF', opacity: 0.85 }} />
            </Drift>
          ))}
          <Drift from={w + 40} to={-60} y={top0 + band * 0.55} ms={26000} offset={0.3}>
            <Bird color="#4E5B68" size={8} />
          </Drift>
        </>
      ) : null}
      {gh > 0 ? (
        <View style={{ position: 'absolute', left: 0, top: h - gh, width: w, height: gh, opacity: home ? 0.4 : 0.22 }}>
          <Box x={0} y={gh - 7} w={w} h={7} color="#4C535B" />
          {Array.from({ length: Math.ceil(w / step) + 1 }, (_, i) => {
            const x = i * step + hash(i) * 6 - 3;
            const th = gh * (0.45 + hash(i * 2.3) * 0.5);
            const bw = 26 + hash(i * 1.7) * 6;
            const color = towers[i % towers.length];
            const rows = Math.max(1, Math.floor((th - 10) / 11));
            return (
              <View key={i}>
                <Box x={x} y={gh - 7 - th} w={bw} h={th} r={2} color={color} />
                {Array.from({ length: rows }, (_, r) => (
                  <View key={r}>
                    <Box x={x + 5} y={gh - 7 - th + 6 + r * 11} w={6} h={5} color={hash(i * 9 + r) > 0.5 ? '#F6E7A6' : '#DDE6EE'} />
                    <Box x={x + bw - 11} y={gh - 7 - th + 6 + r * 11} w={6} h={5} color={hash(i * 5 + r * 3) > 0.6 ? '#F6E7A6' : '#DDE6EE'} />
                  </View>
                ))}
                {i % 6 === 3 ? <Tri x={x + bw - 2} y={gh - 7 - 22} w={18} h={22} color="#5E9B4E" /> : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

/** Height of the city strip along the bottom. Screens keep it free, so buildings never sit behind buttons. */
export function groundHeight(w: number, h: number, home: boolean) {
  if (!home && w > h) return 0; // sideways game screens use every pixel of height
  return Math.round(Math.min(h * (h > w ? 0.1 : 0.12), 90) * (home ? 1 : 0.6));
}

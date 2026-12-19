import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bird, Box, Cloud, Drift, hash, Tri, Twinkle } from './scene';

/**
 * An old town at dusk, where every case happens.
 * - Always: a skyline along the bottom (houses with lit windows, a clock tower, street lamps), faint behind game screens.
 * - Home screen held upright only: the moon, birds and drifting clouds in the empty band between the top buttons
 *   and the title. Nothing ever moves behind a clue, the grid or a button.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w;
  const top0 = insets.top + 72; // below the top buttons
  const band = h * 0.1; // above the title
  const groundH = Math.min(h * (h > w ? 0.13 : 0.1), 120) * (home ? 1 : 0.7);
  const ink = '#3B3F55';
  const lamp = '#F2B84B';
  const step = 62;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sky ? (
        <>
          {/* the moon with a little crater */}
          <Box x={w * 0.76} y={top0 + band * 0.02} w={44} h={44} r={22} color="#FFF4D6" o={0.85} />
          <Box x={w * 0.76 + 8} y={top0 + band * 0.02 + 10} w={10} h={10} r={5} color="#E8DCC0" o={0.9} />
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

      {/* the old town along the bottom */}
      <View style={{ position: 'absolute', left: 0, top: h - groundH, width: w, height: groundH, opacity: home ? 0.22 : 0.13 }}>
        {Array.from({ length: Math.ceil(w / step) + 1 }, (_, i) => {
          const x = i * step + hash(i) * 14 - 7;
          const tower = i % 5 === 2;
          const tall = groundH * (tower ? 0.95 : 0.4 + hash(i * 3.3) * 0.35);
          const top = groundH - tall;
          const bw = tower ? 30 : 48;
          const bx = x + (tower ? 9 : 0);
          return (
            <View key={i}>
              <Box x={bx} y={top} w={bw} h={tall} color={ink} />
              {/* roof */}
              <Tri x={bx - 4} y={top - (tower ? 22 : 14)} w={bw + 8} h={tower ? 22 : 14} color={ink} />
              {/* clock face on the tower, lit windows on houses */}
              {tower ? <Box x={bx + 7} y={top + 8} w={16} h={16} r={8} color="#FFF4D6" /> : null}
              {!tower
                ? [0, 1].map((k) => (hash(i * 5 + k) > 0.35 ? <Box key={k} x={bx + 8 + k * 22} y={top + 10} w={10} h={12} r={2} color={lamp} /> : null))
                : null}
              {/* a street lamp between some houses */}
              {i % 3 === 0 ? (
                <>
                  <Box x={x + step - 9} y={groundH - groundH * 0.5} w={3} h={groundH * 0.5} color={ink} />
                  <Box x={x + step - 13} y={groundH - groundH * 0.5 - 8} w={11} h={10} r={4} color={lamp} />
                </>
              ) : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

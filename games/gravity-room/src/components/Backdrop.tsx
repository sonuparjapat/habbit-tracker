import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bird, Bob, Box, Cloud, Drift, hash, Tri } from './scene';

/**
 * An open sky behind the rooms.
 * - Always: a soft city skyline along the bottom.
 * - Home screen held upright only: clouds, a hot-air balloon and birds, in the empty band between
 *   the top buttons and the title. Nothing ever moves behind the room, a word or a button.
 */
export function Backdrop({ home, skyline = '#4A78B8' }: { home: boolean; skyline?: string }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w;
  const top0 = insets.top + 72;
  const band = h * 0.11;
  const groundH = Math.min(h * (h > w ? 0.12 : 0.09), 100) * (home ? 1 : 0.7); // lower on game screens
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sky ? (
        <>
          {[0, 1].map((i) => (
            <Drift key={i} from={-140} to={w + 40} y={top0 + band * (0.05 + i * 0.4)} ms={60000 + i * 15000} offset={i * 0.45}>
              <Cloud size={22 + i * 6} opacity={0.75} />
            </Drift>
          ))}
          <Drift from={w + 30} to={-60} y={top0 - 6} ms={90000} offset={0.6}>
            <Bob amp={5} ms={4200} style={{ left: 0, top: 0 }}>
              <View style={{ width: 36, height: 58 }}>
                <Box x={0} y={0} w={36} h={41} r={18} color="#FF7A59" o={0.85} />
                <Box x={11} y={0} w={14} h={41} r={7} color="#FFD23D" o={0.85} />
                <Tri x={6} y={33} w={24} h={12} color="#FF7A59" down />
                <Box x={12} y={48} w={12} h={9} r={2} color="#8A5A2B" />
              </View>
            </Bob>
          </Drift>
          {[0, 1].map((i) => (
            <Drift key={`b${i}`} from={-40} to={w + 40} y={top0 + band * (0.5 + i * 0.2)} ms={28000 + i * 6000} offset={i * 0.5}>
              <Bird color="#4A6A8A" size={8} />
            </Drift>
          ))}
        </>
      ) : null}

      {/* city skyline */}
      <View style={{ position: 'absolute', left: 0, top: h - groundH, width: w, height: groundH, opacity: home ? 0.2 : 0.13 }}>
        {Array.from({ length: Math.ceil(w / 46) + 1 }, (_, i) => {
          const x = i * 46 + hash(i) * 10;
          const tall = groundH * (0.3 + hash(i * 3.7) * 0.6);
          const top = groundH - tall;
          return (
            <View key={i}>
              <Box x={x} y={top} w={38} h={tall} color={skyline} />
              {hash(i * 9.1) > 0.7 ? <Box x={x + 17} y={top - 14} w={4} h={14} color={skyline} /> : null}
              {hash(i * 5.3) > 0.6 ? <Tri x={x} y={top - 12} w={38} h={12} color={skyline} /> : null}
            </View>
          );
        })}
      </View>
    </View>
  );
}

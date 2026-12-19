import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bird, Box, Drift, hash, Sway, Tri } from './scene';

/**
 * A village evening behind the table.
 * - Always: a palace with domes, huts and mango trees along the bottom, in soft colours.
 * - Home screen held upright only: kites, birds and bunting, in the empty band between the top
 *   buttons and the title. Nothing ever moves behind a chit, a word or a button.
 */
export function Backdrop({ home }: { home: boolean }) {
  const { width: w, height: h } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const sky = home && h > w;
  const top0 = insets.top + 72;
  const band = h * 0.11;
  const base = Math.min(h * (h > w ? 0.13 : 0.1), 115) * (home ? 1 : 0.7); // lower on game screens
  const flags = Math.max(6, Math.floor(w / 46));
  const FLAG = ['#B8321E', '#F2A900', '#2E8B57', '#7A4AC8', '#E86A2F'];
  const KITE = ['#E8542F', '#7A4AC8', '#2E8B57'];
  const s = base / 115; // the village shrinks on short screens
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sky ? (
        <>
          {[0, 1, 2].map((i) => (
            <Sway key={i} deg={7} ms={2600 + i * 700} style={{ left: w * (0.1 + i * 0.36), top: top0 + band * (i % 2) * 0.15, width: 26, height: band * 0.8, transformOrigin: 'bottom' }}>
              <View style={{ position: 'absolute', left: 4, top: 0, width: 18, height: 18, backgroundColor: KITE[i], opacity: 0.6, transform: [{ rotate: '45deg' }] }} />
              <View style={{ position: 'absolute', left: 12, top: 22, width: 1.5, height: band * 0.8 - 22, backgroundColor: '#3A1810', opacity: 0.25 }} />
            </Sway>
          ))}
          {[0, 1].map((i) => (
            <Drift key={`b${i}`} from={w + 40} to={-40} y={top0 + band * (0.3 + i * 0.2)} ms={30000 + i * 7000} offset={i * 0.5}>
              <Bird color="#7A4A2A" size={8} />
            </Drift>
          ))}
          <Sway deg={1} ms={4800} style={{ left: 0, top: top0 + band * 0.9, width: w, height: 20 }}>
            <View style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 1.5, backgroundColor: '#3A1810', opacity: 0.25 }} />
            {Array.from({ length: flags }, (_, i) => (
              <Tri key={i} x={(i + 0.5) * (w / flags) - 7} y={1} w={14} h={15} color={FLAG[i % FLAG.length]} down />
            ))}
          </Sway>
        </>
      ) : null}

      {/* the palace and the village */}
      <View style={{ position: 'absolute', left: 0, top: h - base, width: w, height: base, opacity: home ? 0.2 : 0.13 }}>
        <Box x={w / 2 - 70 * s} y={base - 60 * s} w={140 * s} h={60 * s} color="#A0522D" />
        <Box x={w / 2 - 32 * s} y={base - 100 * s} w={64 * s} h={64 * s} r={32 * s} color="#A0522D" />
        {[-1, 1].map((d) => (
          <View key={d}>
            <Box x={w / 2 + d * 82 * s - 9 * s} y={base - 96 * s} w={18 * s} h={96 * s} color="#A0522D" />
            <Box x={w / 2 + d * 82 * s - 13 * s} y={base - 110 * s} w={26 * s} h={26 * s} r={13 * s} color="#A0522D" />
          </View>
        ))}
        {Array.from({ length: Math.ceil(w / 64) + 1 }, (_, i) => {
          const x = i * 64 + hash(i) * 14;
          if (Math.abs(x + 24 - w / 2) < 120 * s) return null; // leave room for the palace
          return hash(i * 4.4) > 0.5 ? (
            <View key={i}>
              <Box x={x} y={base - 30 * s} w={46 * s} h={30 * s} color="#A0522D" />
              <Tri x={x - 6 * s} y={base - 52 * s} w={58 * s} h={22 * s} color="#A0522D" />
            </View>
          ) : (
            <View key={i}>
              <Box x={x + 20 * s} y={base - 34 * s} w={7 * s} h={34 * s} color="#7A3E1D" />
              <Box x={x + 4 * s} y={base - 66 * s} w={40 * s} h={40 * s} r={20 * s} color="#3E8B4F" />
            </View>
          );
        })}
      </View>
    </View>
  );
}

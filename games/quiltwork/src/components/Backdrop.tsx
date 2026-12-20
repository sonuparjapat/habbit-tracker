import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FABRIC } from '../theme';
import { Bob, Box, Drift, hash, Sway, Tri } from './scene';

/**
 * A cosy sewing room.
 * - Always: a shelf along the bottom with rolled fabric bolts and thread spools (faint behind game screens).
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
  const wood = '#8A5A33';
  const flags = Math.ceil(w / 34);
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {sky ? (
        <>
          {/* bunting: a string with little fabric flags */}
          <View style={{ position: 'absolute', left: 0, top: top0, width: w, height: 2, backgroundColor: '#C9A27A', opacity: 0.7 }} />
          {Array.from({ length: flags }, (_, i) => (
            <Sway key={i} deg={5} ms={2600 + (i % 3) * 400} style={{ left: i * 34 + 6, top: top0 + 1, transformOrigin: 'top' }}>
              <Tri x={0} y={0} w={22} h={20} color={FABRIC[1 + (i % 8)].main} down />
            </Sway>
          ))}
          {[0, 1, 2].map((i) => (
            <Drift key={i} from={-30} to={w + 30} y={top0 + 30 + band * (0.15 + i * 0.3)} ms={26000 + i * 7000} offset={i * 0.37}>
              <Bob amp={4} ms={2200 + i * 500} style={{ left: 0, top: 0 }}>
                <SewButton size={12 + i * 3} color={FABRIC[[5, 3, 7][i]].dot} />
              </Bob>
            </Drift>
          ))}
        </>
      ) : null}

      {/* the shelf along the bottom: fabric bolts and spools of thread */}
      {shelfH > 0 ? (
      <View style={{ position: 'absolute', left: 0, top: h - shelfH, width: w, height: shelfH, opacity: home ? 0.32 : 0.18 }}>
        <Box x={0} y={shelfH - 8} w={w} h={8} color={wood} />
        {Array.from({ length: Math.ceil(w / 44) + 1 }, (_, i) => {
          const spool = i % 4 === 3;
          const x = i * 44 + hash(i) * 8;
          const f = FABRIC[1 + Math.floor(hash(i * 2.1) * 8)];
          if (spool) {
            const sh = shelfH * 0.45;
            return (
              <View key={i}>
                <Box x={x + 6} y={shelfH - 8 - sh} w={26} h={6} r={2} color={wood} />
                <Box x={x + 9} y={shelfH - 8 - sh + 6} w={20} h={sh - 12} color={f.main} />
                <Box x={x + 6} y={shelfH - 14} w={26} h={6} r={2} color={wood} />
              </View>
            );
          }
          const bh = shelfH * (0.55 + hash(i * 3.7) * 0.35);
          return (
            <View key={i}>
              <Box x={x} y={shelfH - 8 - bh} w={38} h={bh} r={8} color={f.main} />
              <Box x={x + 4} y={shelfH - 8 - bh + 6} w={30} h={3} r={2} color={f.dot} />
            </View>
          );
        })}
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

/** A little four-hole sewing button. */
function SewButton({ size, color }: { size: number; color: string }) {
  const hole = size * 0.18;
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color, alignItems: 'center', justifyContent: 'center', opacity: 0.85 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', width: hole * 2.8, gap: hole * 0.8 }}>
        {[0, 1, 2, 3].map((k) => (
          <View key={k} style={{ width: hole, height: hole, borderRadius: hole, backgroundColor: 'rgba(0,0,0,0.35)' }} />
        ))}
      </View>
    </View>
  );
}

import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';
import type { StallTheme } from '../theme';
import { FONT } from '../theme';
import { Glass } from './Glass';

// The glasses on show: two finished ones and two still mixed
const SHOWCASE = [[0, 0, 1, 1], [2, 2, 2, 2], [3, 1, 1, 0], [4, 4, 4, 4]];

/**
 * The sharbat stall picture: a striped awning with glowing bulbs, a sign, and glasses on a wooden counter.
 * Purely a picture.
 */
export function Stall({ theme, look, width, symbols, selected = 2 }: { theme: StallTheme; look: number; width: number; symbols: boolean; selected?: number }) {
  const scallop = 22;
  const n = Math.ceil(width / scallop) + 1;
  const glassW = Math.min(52, Math.floor((width - 70) / 4));
  return (
    <View style={[styles.box, { width }]} accessible accessibilityLabel={`Your ${theme.name} stall`}>
      <LinearGradient colors={[theme.top, theme.bottom]} style={StyleSheet.absoluteFill} />
      {/* awning */}
      <View style={[styles.awning, { backgroundColor: theme.awning }]}>
        {Array.from({ length: Math.ceil(width / 26) }, (_, i) => (i % 2 ? <View key={i} style={[styles.stripe, { left: i * 26 }]} /> : null))}
      </View>
      <View style={styles.scallops}>
        {Array.from({ length: n }, (_, i) => (
          <View key={i} style={[styles.scallop, { left: i * scallop - 2, width: scallop + 2, backgroundColor: i % 2 ? '#FFFFFF' : theme.awning }]} />
        ))}
      </View>
      {/* bulbs */}
      <View style={styles.bulbs}>
        {Array.from({ length: Math.floor(width / 34) }, (_, i) => {
          const c = theme.lights[i % theme.lights.length];
          return <View key={i} style={[styles.bulb, { backgroundColor: c, boxShadow: `0 0 10px ${c}`, marginTop: Math.sin((i / Math.max(1, Math.floor(width / 34) - 1)) * Math.PI) * 8 }]} />;
        })}
      </View>
      {/* sign */}
      <View style={styles.sign}>
        <Text style={styles.signText}>SHARBAT</Text>
      </View>
      {/* glasses on the counter */}
      <View style={styles.glasses}>
        {SHOWCASE.map((g, i) => (
          <Glass key={i} layers={g} width={glassW} look={look} selected={i === selected} complete={g.every((x) => x === g[0])} symbols={symbols} label="Sharbat glass" picture />
        ))}
      </View>
      <View style={styles.counter}>
        <LinearGradient colors={['#C98A55', '#8E5530']} style={StyleSheet.absoluteFill} />
        <View style={styles.counterLip} />
        {[0.2, 0.5, 0.8].map((x) => (
          <View key={x} style={[styles.plank, { left: `${x * 100}%` }]} />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 26, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(120,85,60,0.25)', boxShadow: '0 10px 22px rgba(90,50,20,0.25)', alignItems: 'center' },
  awning: { alignSelf: 'stretch', height: 30, overflow: 'hidden' },
  stripe: { position: 'absolute', top: 0, bottom: 0, width: 26, backgroundColor: 'rgba(255,255,255,0.9)' },
  scallops: { alignSelf: 'stretch', height: 12 },
  scallop: { position: 'absolute', top: -6, height: 16, borderBottomLeftRadius: 11, borderBottomRightRadius: 11 },
  bulbs: { flexDirection: 'row', justifyContent: 'space-around', alignSelf: 'stretch', paddingHorizontal: 10, marginTop: 2 },
  bulb: { width: 8, height: 10, borderRadius: 5 },
  sign: { marginTop: 8, backgroundColor: '#7A4527', borderRadius: 10, paddingHorizontal: 14, paddingVertical: 3, borderWidth: 2, borderColor: '#C98A55' },
  signText: { fontFamily: FONT.bold, fontSize: 13, color: '#FFE3B0', letterSpacing: 3 },
  glasses: { flexDirection: 'row', gap: 12, alignItems: 'flex-end', marginTop: 2, zIndex: 2 },
  counter: { alignSelf: 'stretch', height: 34, marginTop: -6, overflow: 'hidden' },
  counterLip: { position: 'absolute', left: 0, right: 0, top: 0, height: 5, backgroundColor: 'rgba(255,255,255,0.3)' },
  plank: { position: 'absolute', top: 8, bottom: 0, width: 2, backgroundColor: 'rgba(60,30,10,0.25)' },
});

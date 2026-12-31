import { LinearGradient } from 'expo-linear-gradient';
import { Image, StyleSheet, Text, View } from 'react-native';
import { AWNING_ART, PIC, SCENE_ART } from '../pictures';
import { FONT, THEMES, type StallTheme } from '../theme';
import { Glass } from './Glass';

// The glasses on show: two finished ones and two still mixed
const SHOWCASE = [[0, 0, 1, 1], [2, 2, 2, 2], [3, 1, 1, 0], [4, 4, 4, 4]];

/**
 * The sharbat stall picture: a striped awning with glowing bulbs, a sign, and glasses on a wooden counter.
 * Purely a picture.
 */
export function Stall({ theme, look, width, symbols, selected = 2 }: { theme: StallTheme; look: number; width: number; symbols: boolean; selected?: number }) {
  const kind = Math.max(0, THEMES.indexOf(theme));
  const glassW = Math.min(52, Math.floor((width - 70) / 4));
  return (
    <View style={[styles.box, { width }]} accessible accessibilityLabel={`Your ${theme.name} stall`}>
      <LinearGradient colors={[theme.top, theme.bottom]} style={StyleSheet.absoluteFill} />
      {/* the street of this theme, cut off at the sides */}
      <View style={styles.street}>
        <Image source={SCENE_ART[kind]} style={{ width: 170 * 4.29, height: 170 }} />
      </View>
      <View style={styles.awning}>
        <Image source={AWNING_ART[kind]} style={{ width: 54 * 25, height: 54 }} />
      </View>
      <View style={styles.sign}>
        <Image source={PIC.sign} style={{ position: 'absolute', left: 0, top: 0, width: 132, height: 35 }} />
        <Text style={styles.signText}>SHARBAT</Text>
      </View>
      {/* glasses on the counter */}
      <View style={styles.glasses}>
        {SHOWCASE.map((g, i) => (
          <Glass key={i} layers={g} width={glassW} look={look} selected={i === selected} complete={g.every((x) => x === g[0])} symbols={symbols} label="Sharbat glass" picture />
        ))}
      </View>
      <View style={styles.counter}>
        <Image source={PIC.counter} style={{ width: '100%', height: 40 }} resizeMode="cover" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderRadius: 26, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(120,85,60,0.25)', boxShadow: '0 10px 22px rgba(90,50,20,0.25)', alignItems: 'center' },
  street: { position: 'absolute', left: 0, right: 0, bottom: 26, height: 170, alignItems: 'center', overflow: 'hidden' },
  awning: { alignSelf: 'stretch', height: 54, alignItems: 'center', overflow: 'hidden' },
  sign: { width: 132, height: 35, marginTop: 4, alignItems: 'center', justifyContent: 'center' },
  signText: { fontFamily: FONT.bold, fontSize: 13, color: '#FFE3B0', letterSpacing: 3 },
  glasses: { flexDirection: 'row', gap: 12, alignItems: 'flex-end', marginTop: 2, zIndex: 2 },
  counter: { alignSelf: 'stretch', height: 40, marginTop: -6, overflow: 'hidden' },
});

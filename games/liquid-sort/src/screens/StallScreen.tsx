import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Glass } from '../components/Glass';
import { Stall } from '../components/Stall';
import { IconBtn, Screen } from '../components/ui';
import { play, vibrate } from '../sound';
import { chooseGlass, chooseTheme, itemOpen, totalStars, useSave } from '../store';
import { C, FONT, GLASSES, THEMES } from '../theme';

/** Dress up your stall: glass styles and stall themes, opened by collecting stars. */
export function StallScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const stars = totalStars(save);
  const theme = THEMES[save.theme] ?? THEMES[0];

  const pick = (fn: () => void) => {
    play('done');
    vibrate.tap();
    fn();
  };

  const card = (key: string, name: string, need: number, on: boolean, onPress: () => void, picture: React.ReactNode) => {
    const open = itemOpen(save, need);
    return (
      <Pressable
        key={key}
        accessibilityRole="button"
        accessibilityLabel={open ? `${name}${on ? ', in use' : ''}` : `${name}, locked: collect ${need} stars`}
        disabled={!open || on}
        onPress={() => pick(onPress)}
        style={({ pressed }) => [styles.card, on && styles.cardOn, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
        <View style={[styles.pic, !open && { opacity: 0.35 }]}>{picture}</View>
        <Text style={styles.name} numberOfLines={1}>
          {name}
        </Text>
        <View style={[styles.tag, on ? styles.tagOn : open ? styles.tagOpen : styles.tagLocked]}>
          <Text style={[styles.tagText, on && { color: '#FFFFFF' }]}>{on ? '✓ In use' : open ? 'Use' : `🔒 ★ ${need}`}</Text>
        </View>
      </Pressable>
    );
  };

  const lists = (
    <View style={{ gap: 10 }}>
      <Text style={styles.head}>Glasses</Text>
      <View style={styles.grid}>
        {GLASSES.map((g, i) =>
          card(g.name, g.name, g.stars, save.glass === i, () => chooseGlass(i), <Glass layers={[i % 12, i % 12, i % 12, i % 12]} width={30} look={i} selected={false} complete symbols={false} label={`${g.name} glass`} picture />),
        )}
      </View>
      <Text style={styles.head}>Stall themes</Text>
      <View style={styles.grid}>
        {THEMES.map((t, i) =>
          card(
            t.name,
            t.name,
            t.stars,
            save.theme === i,
            () => chooseTheme(i),
            <View style={styles.swatch}>
              <LinearGradient colors={[t.top, t.bottom]} style={StyleSheet.absoluteFill} />
              <View style={[styles.swAwning, { backgroundColor: t.awning }]}>
                {[1, 3, 5].map((k) => (
                  <View key={k} style={[styles.swStripe, { left: k * 10 }]} />
                ))}
              </View>
              <View style={styles.swCounter} />
            </View>,
          ),
        )}
      </View>
    </View>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <Text style={styles.title}>My stall</Text>
        <View style={styles.chip} accessibilityLabel={`${stars} stars`}>
          <Text style={{ color: C.gold, fontSize: 15 }}>★</Text>
          <Text style={styles.chipText}>{stars}</Text>
        </View>
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 16, marginTop: 10 }}>
          <View style={{ flex: 0.9, alignItems: 'center', justifyContent: 'center' }}>
            <Stall theme={theme} look={save.glass} width={Math.min(width * 0.4, 340)} symbols={save.settings.symbols} selected={-1} />
          </View>
          <ScrollView style={{ flex: 1.1 }} contentContainerStyle={{ paddingBottom: 12 }}>
            {lists}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ gap: 14, paddingVertical: 12, alignItems: 'stretch' }}>
          <View style={{ alignItems: 'center' }}>
            <Stall theme={theme} look={save.glass} width={Math.min(width - 40, 340)} symbols={save.settings.symbols} selected={-1} />
          </View>
          <Text style={styles.hint}>Collect stars in levels to open new glasses and themes.</Text>
          {lists}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, height: 36, boxShadow: '0 2px 0 rgba(120,85,60,0.18)' },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  hint: { fontFamily: FONT.body, fontSize: 13, color: C.soft, textAlign: 'center' },
  head: { fontFamily: FONT.bold, fontSize: 13, color: C.accentDark, letterSpacing: 2, textTransform: 'uppercase' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { flexGrow: 1, flexBasis: 96, maxWidth: 140, alignItems: 'center', gap: 4, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 10, borderWidth: 1, borderColor: 'rgba(120,85,60,0.15)', boxShadow: '0 3px 0 rgba(120,85,60,0.18)' },
  cardOn: { borderColor: C.accent, borderWidth: 2.5 },
  pic: { height: 92, alignItems: 'center', justifyContent: 'flex-end' },
  name: { fontFamily: FONT.bold, fontSize: 14, color: C.ink },
  tag: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3 },
  tagOn: { backgroundColor: C.accent },
  tagOpen: { backgroundColor: '#FFE9D2' },
  tagLocked: { backgroundColor: '#F1E4D8' },
  tagText: { fontFamily: FONT.bold, fontSize: 12, color: C.ink },
  swatch: { width: 70, height: 70, borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(120,85,60,0.2)', marginBottom: 6 },
  swAwning: { height: 16, overflow: 'hidden' },
  swStripe: { position: 'absolute', top: 0, bottom: 0, width: 10, backgroundColor: 'rgba(255,255,255,0.9)' },
  swCounter: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 14, backgroundColor: '#A86A3C' },
});

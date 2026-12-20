import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { HeroOrb } from '../components/Board';
import { DemoBoard } from '../components/DemoBoard';
import { IconBtn, Screen } from '../components/ui';
import { play, vibrate } from '../sound';
import { chooseHero, chooseLab, itemOpen, totalStars, useSave } from '../store';
import { C, FONT, HEROES, LABS, type LabTheme } from '../theme';

/** The hero lab: hero looks and room themes, opened by collecting stars. A live room shows the choice. */
export function LabScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const stars = totalStars(save);

  const pick = (fn: () => void) => {
    play('plate');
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
        <View style={[styles.pic, !open && { opacity: 0.3 }]} pointerEvents="none">
          {picture}
        </View>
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
      <Text style={styles.head}>Heroes</Text>
      <View style={styles.grid}>{HEROES.map((h, i) => card(h.name, h.name, h.stars, save.hero === i, () => chooseHero(i), <HeroOrb look={h} size={46} />))}</View>
      <Text style={styles.head}>Rooms</Text>
      <View style={styles.grid}>{LABS.map((l, i) => card(l.name, l.name, l.stars, save.lab === i, () => chooseLab(i), <MiniRoom lab={l} />))}</View>
    </View>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <Text style={styles.title}>Hero lab</Text>
        <View style={styles.chip} accessibilityLabel={`${stars} stars`}>
          <Text style={{ color: C.gold, fontSize: 15 }}>★</Text>
          <Text style={styles.chipText}>{stars}</Text>
        </View>
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 16, marginTop: 8 }}>
          <View style={{ flex: 0.8, alignItems: 'center', justifyContent: 'center' }}>
            <DemoBoard width={Math.min(height - 140, width * 0.32, 260)} symbols={save.settings.symbols} />
          </View>
          <ScrollView style={{ flex: 1.2 }} contentContainerStyle={{ paddingBottom: 12 }}>
            {lists}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ gap: 12, paddingVertical: 10 }}>
          <View style={{ alignItems: 'center' }}>
            <DemoBoard width={Math.min(width * 0.6, 240)} symbols={save.settings.symbols} />
          </View>
          <Text style={styles.hint}>Collect stars in levels to open new heroes and rooms.</Text>
          {lists}
        </ScrollView>
      )}
    </Screen>
  );
}

/** A tiny room picture in a theme's colours: checker floor, a wall, a plate and the star. */
function MiniRoom({ lab }: { lab: LabTheme }) {
  const cs = 15;
  return (
    <View style={[styles.mini, { backgroundColor: lab.edge, borderColor: lab.glow }]}>
      <LinearGradient colors={[lab.top, lab.bottom]} style={StyleSheet.absoluteFill} />
      {Array.from({ length: 16 }, (_, i) => {
        const x = i % 4;
        const y = Math.floor(i / 4);
        const wall = i === 5 || i === 6 || i === 9;
        return <View key={i} style={{ position: 'absolute', left: 2 + x * cs, top: 2 + y * cs, width: cs - 2, height: cs - 2, borderRadius: 3, backgroundColor: wall ? lab.wall : (x + y) % 2 ? lab.floorAlt : lab.floor }} />;
      })}
      <View style={{ position: 'absolute', left: 2 + 3, top: 2 + 3 * cs + 3, width: 8, height: 8, borderRadius: 4, borderWidth: 2, borderColor: '#FFB020' }} />
      <Text style={{ position: 'absolute', left: 2 + 3 * cs + 1, top: 2 - 1, fontSize: 12, color: C.gold }}>★</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.card, borderRadius: 14, paddingHorizontal: 12, height: 36, borderWidth: 1, borderColor: C.cardLight },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  hint: { fontFamily: FONT.body, fontSize: 13, color: C.soft, textAlign: 'center' },
  head: { fontFamily: FONT.bold, fontSize: 13, color: C.hero, letterSpacing: 2, textTransform: 'uppercase' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { flexGrow: 1, flexBasis: 86, maxWidth: 130, alignItems: 'center', gap: 4, backgroundColor: C.card, borderRadius: 18, padding: 10, borderWidth: 1, borderColor: C.cardLight },
  cardOn: { borderColor: C.hero, borderWidth: 2.5 },
  pic: { height: 70, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONT.bold, fontSize: 13, color: C.ink },
  tag: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3 },
  tagOn: { backgroundColor: C.accent },
  tagOpen: { backgroundColor: C.cardLight },
  tagLocked: { backgroundColor: 'rgba(0,0,0,0.25)' },
  tagText: { fontFamily: FONT.bold, fontSize: 12, color: C.ink },
  mini: { width: 64, height: 64, borderRadius: 12, overflow: 'hidden', borderWidth: 2 },
});

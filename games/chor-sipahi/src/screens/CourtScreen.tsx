import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Chit } from '../components/Chit';
import { IconBtn, Screen } from '../components/ui';
import { CARPET_ART } from '../pictures';
import { play, vibrate } from '../sound';
import { chooseChits, chooseCloth, itemOpen, totalStars, useSave } from '../store';
import { C, CHIT_DESIGNS, CLOTHS, FONT } from '../theme';

/** The royal court: chit designs and table cloths, opened by collecting stars. */
export function CourtScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const stars = totalStars(save);
  const cloth = CLOTHS[save.cloth] ?? CLOTHS[0];

  const pick = (fn: () => void) => {
    play('flip');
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
        <View style={[styles.pic, !open && { opacity: 0.35 }]} pointerEvents="none">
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
      <Text style={styles.head}>Chit designs</Text>
      <View style={styles.grid}>{CHIT_DESIGNS.map((d, i) => card(d.name, d.name, d.stars, save.chits === i, () => chooseChits(i), <Chit role={null} faceUp={false} width={48} design={i} />))}</View>
      <Text style={styles.head}>Table cloths</Text>
      <View style={styles.grid}>
        {CLOTHS.map((c, i) =>
          card(
            c.name,
            c.name,
            c.stars,
            save.cloth === i,
            () => chooseCloth(i),
            <View style={[styles.swatch, { borderColor: c.border }]}>
              <Image source={CARPET_ART[i]} style={{ position: 'absolute', width: 64, height: 86, top: -15 }} />
              <View style={[styles.swLine, { borderColor: c.border }]} />
              <View style={[styles.swDot, { backgroundColor: c.dots }]} />
            </View>,
          ),
        )}
      </View>
    </View>
  );

  // the preview: all four chits on the chosen cloth, one face down in the chosen design
  const preview = (
    <View style={[styles.preview, { borderColor: cloth.border }]}>
      <View style={StyleSheet.absoluteFill}>
        <Image source={CARPET_ART[CLOTHS.indexOf(cloth)]} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
      </View>
      {([0, 1, 2, 3] as const).map((r) => (
        <Chit key={r} role={r} faceUp={r !== 3} width={wide ? 50 : 58} />
      ))}
    </View>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <Text style={styles.title}>Royal court</Text>
        <View style={styles.chip} accessibilityLabel={`${stars} stars`}>
          <Text style={{ color: C.gold, fontSize: 15 }}>★</Text>
          <Text style={styles.chipText}>{stars}</Text>
        </View>
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 16, marginTop: 8 }}>
          <View style={{ flex: 0.9, alignItems: 'center', justifyContent: 'center' }}>{preview}</View>
          <ScrollView style={{ flex: 1.1 }} contentContainerStyle={{ paddingBottom: 12 }}>
            {lists}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ gap: 12, paddingVertical: 10 }}>
          {preview}
          <Text style={styles.hint}>Collect stars at the tables to open new chits and cloths.</Text>
          {lists}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, height: 36, boxShadow: '0 2px 0 rgba(90,40,20,0.18)' },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  hint: { fontFamily: FONT.body, fontSize: 13, color: C.soft, textAlign: 'center' },
  head: { fontFamily: FONT.bold, fontSize: 13, color: C.accentDark, letterSpacing: 2, textTransform: 'uppercase' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { flexGrow: 1, flexBasis: 86, maxWidth: 130, alignItems: 'center', gap: 4, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 10, borderWidth: 1, borderColor: 'rgba(90,40,20,0.12)', boxShadow: '0 3px 0 rgba(90,40,20,0.16)' },
  cardOn: { borderColor: C.accent, borderWidth: 2.5 },
  pic: { height: 70, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONT.bold, fontSize: 13, color: C.ink },
  tag: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3 },
  tagOn: { backgroundColor: C.accent },
  tagOpen: { backgroundColor: '#FFE3CC' },
  tagLocked: { backgroundColor: '#F1E4D8' },
  tagText: { fontFamily: FONT.bold, fontSize: 12, color: C.ink },
  swatch: { width: 64, height: 56, borderRadius: 14, overflow: 'hidden', borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  swLine: { position: 'absolute', left: 4, right: 4, top: 4, bottom: 4, borderRadius: 9, borderWidth: 1.5, borderStyle: 'dashed', opacity: 0.5 },
  swDot: { width: 10, height: 10, borderRadius: 5, opacity: 0.7 },
  preview: { overflow: 'hidden', flexDirection: 'row', justifyContent: 'center', gap: 10, padding: 18, borderRadius: 26, borderWidth: 3, alignSelf: 'center' },
});

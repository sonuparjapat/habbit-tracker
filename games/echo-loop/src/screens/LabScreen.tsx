import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Robot } from '../components/Board';
import { DemoBoard } from '../components/DemoBoard';
import { IconBtn, Screen } from '../components/ui';
import { FLOOR_ART, HERO_ART, PLATE_ART, ROOM, WALL_ART } from '../pictures';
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
          <Text style={[styles.tagText, on && { color: '#FFFFFF' }]} numberOfLines={1}>{on ? '✓ In use' : open ? 'Use' : `🔒 ★\u00A0${need}`}</Text>
        </View>
      </Pressable>
    );
  };

  const lists = (
    <View style={{ gap: 10 }}>
      <Text style={styles.head}>Heroes</Text>
      <View style={styles.grid}>{HEROES.map((h, i) => card(h.name, h.name, h.stars, save.hero === i, () => chooseHero(i), <Robot art={HERO_ART[i]} size={68} />))}</View>
      <Text style={styles.head}>Rooms</Text>
      <View style={styles.grid}>{LABS.map((l, i) => card(l.name, l.name, l.stars, save.lab === i, () => chooseLab(i), <MiniRoom lab={l} at={i} />))}</View>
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

/** A tiny room in a theme's own floor and walls, with a plate and the star. */
function MiniRoom({ lab, at }: { lab: LabTheme; at: number }) {
  const cs = 17;
  const cell = (i: number) => ({ position: 'absolute' as const, left: (i % 4) * cs, top: Math.floor(i / 4) * cs });
  const stand = (i: number) => ({ position: 'absolute' as const, left: ((i % 4) - 0.125) * cs, top: (Math.floor(i / 4) - 0.25) * cs, width: cs * 1.25, height: cs * 1.375 });
  return (
    <View style={[styles.mini, { borderColor: lab.glow }]}>
      {Array.from({ length: 16 }, (_, i) => (
        <Image key={i} source={FLOOR_ART[at][((i % 4) + Math.floor(i / 4)) % 2]} style={[cell(i), { width: cs, height: cs }]} />
      ))}
      <Image source={ROOM.star} style={[cell(3), { width: cs, height: cs }]} />
      {[5, 6, 9].map((i) => (
        <Image key={i} source={WALL_ART[at][0]} style={stand(i)} />
      ))}
      <Image source={PLATE_ART[0][1]} style={stand(12)} />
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
  pic: { height: 76, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONT.bold, fontSize: 13, color: C.ink },
  tag: { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 3 },
  tagOn: { backgroundColor: C.accent },
  tagOpen: { backgroundColor: C.cardLight },
  tagLocked: { backgroundColor: 'rgba(0,0,0,0.25)' },
  tagText: { fontFamily: FONT.bold, fontSize: 12, color: C.ink },
  mini: { width: 72, height: 72, borderRadius: 12, overflow: 'hidden', borderWidth: 2 },
});

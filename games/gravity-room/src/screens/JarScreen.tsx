import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { DemoRoom } from '../components/DemoRoom';
import { MarbleBall } from '../components/Room';
import { IconBtn, Screen } from '../components/ui';
import { FLOOR_ART, FRAME_ART, THING, WALL_ART } from '../pictures';
import { play, vibrate } from '../sound';
import { chooseMarble, chooseRoom, itemOpen, totalStars, useSave } from '../store';
import { C, FONT, MARBLES, ROOMS } from '../theme';

/** The marble jar: marbles and room styles, opened by collecting stars. A live room shows the choice. */
export function JarScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const stars = totalStars(save);

  const pick = (fn: () => void) => {
    play('thud');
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
          <Text style={[styles.tagText, on && { color: '#FFFFFF' }]} numberOfLines={1}>{on ? '✓ In use' : open ? 'Use' : `🔒 ★\u00A0${need}`}</Text>
        </View>
      </Pressable>
    );
  };

  const lists = (
    <View style={{ gap: 10 }}>
      <Text style={styles.head}>Marbles</Text>
      <View style={styles.grid}>{MARBLES.map((m, i) => card(m.name, m.name, m.stars, save.marble === i, () => chooseMarble(i), <MarbleBall look={m} d={52} />))}</View>
      <Text style={styles.head}>Rooms</Text>
      <View style={styles.grid}>{ROOMS.map((r, i) => card(r.name, r.name, r.stars, save.room === i, () => chooseRoom(i), <MiniRoom at={i} />))}</View>
    </View>
  );

  const preview = (w: number) => (
    <View style={{ alignItems: 'center', justifyContent: 'center', padding: w * 0.12 }}>
      <DemoRoom width={w} marble={save.marble} look={save.room} bold={save.settings.bold} />
    </View>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <Text style={styles.title}>Marble jar</Text>
        <View style={styles.chip} accessibilityLabel={`${stars} stars`}>
          <Text style={{ color: C.gold, fontSize: 15 }}>★</Text>
          <Text style={styles.chipText}>{stars}</Text>
        </View>
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 16, marginTop: 8 }}>
          <View style={{ flex: 0.8, alignItems: 'center', justifyContent: 'center' }}>{preview(Math.min(height - 150, width * 0.3, 260))}</View>
          <ScrollView style={{ flex: 1.2 }} contentContainerStyle={{ paddingBottom: 12 }}>
            {lists}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ gap: 10, paddingVertical: 8 }}>
          <View style={{ alignItems: 'center' }}>{preview(Math.min(width * 0.5, 220))}</View>
          <Text style={styles.hint}>Collect stars in levels to open new marbles and rooms.</Text>
          {lists}
        </ScrollView>
      )}
    </Screen>
  );
}

/** A tiny room in its own walls and floor, with the hole and its frame. */
function MiniRoom({ at }: { at: number }) {
  const cs = 17;
  const blocks = [0, 1, 4, 5, 10, 14];
  return (
    <View style={styles.mini}>
      {Array.from({ length: 16 }, (_, i) => (
        <Image key={i} source={blocks.includes(i) ? WALL_ART[at][i % 2] : FLOOR_ART[at][((i % 4) + Math.floor(i / 4)) % 2]} style={{ position: 'absolute', left: 2 + (i % 4) * cs, top: 2 + Math.floor(i / 4) * cs, width: cs + 0.5, height: cs + 0.5 }} />
      ))}
      <Image source={THING.hole} style={{ position: 'absolute', left: 2 + 3 * cs, top: 2 + 3 * cs, width: cs, height: cs }} />
      <Image source={FRAME_ART[at]} style={{ position: 'absolute', left: 0, top: 0, width: 72, height: 72 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, height: 36, boxShadow: '0 2px 0 rgba(40,70,120,0.18)' },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  hint: { fontFamily: FONT.body, fontSize: 13, color: C.soft, textAlign: 'center' },
  head: { fontFamily: FONT.bold, fontSize: 13, color: C.accentDark, letterSpacing: 2, textTransform: 'uppercase' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { flexGrow: 1, flexBasis: 86, maxWidth: 130, alignItems: 'center', gap: 4, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 10, borderWidth: 1, borderColor: 'rgba(40,70,120,0.12)', boxShadow: '0 3px 0 rgba(40,70,120,0.16)' },
  cardOn: { borderColor: C.accent, borderWidth: 2.5 },
  pic: { height: 72, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONT.bold, fontSize: 14, color: C.ink },
  tag: { borderRadius: 10, paddingHorizontal: 7, paddingVertical: 3 },
  tagOn: { backgroundColor: C.accent },
  tagOpen: { backgroundColor: '#DCEBFF' },
  tagLocked: { backgroundColor: '#E8EEF6' },
  tagText: { fontFamily: FONT.bold, fontSize: 12, color: C.ink },
  mini: { width: 72, height: 72, borderRadius: 7, overflow: 'hidden' },
});

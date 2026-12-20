import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { DemoRoom } from '../components/DemoRoom';
import { MarbleBall } from '../components/Room';
import { IconBtn, Screen } from '../components/ui';
import { play, vibrate } from '../sound';
import { chooseMarble, chooseRoom, itemOpen, totalStars, useSave } from '../store';
import { C, FONT, MARBLES, ROOMS, type RoomStyle } from '../theme';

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
          <Text style={[styles.tagText, on && { color: '#FFFFFF' }]}>{on ? '✓ In use' : open ? 'Use' : `🔒 ★ ${need}`}</Text>
        </View>
      </Pressable>
    );
  };

  const lists = (
    <View style={{ gap: 10 }}>
      <Text style={styles.head}>Marbles</Text>
      <View style={styles.grid}>{MARBLES.map((m, i) => card(m.name, m.name, m.stars, save.marble === i, () => chooseMarble(i), <MarbleBall look={m} d={52} />))}</View>
      <Text style={styles.head}>Rooms</Text>
      <View style={styles.grid}>{ROOMS.map((r, i) => card(r.name, r.name, r.stars, save.room === i, () => chooseRoom(i), <MiniRoom st={r} />))}</View>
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

/** A tiny room picture: frame, checker floor, two wall blocks and the hole. */
function MiniRoom({ st }: { st: RoomStyle }) {
  const cs = 16;
  const blocks = [0, 1, 4, 5, 10, 14];
  return (
    <View style={[styles.mini, { borderColor: st.frame, backgroundColor: st.floor }]}>
      {Array.from({ length: 16 }, (_, i) => {
        const x = i % 4;
        const y = Math.floor(i / 4);
        if (blocks.includes(i))
          return <View key={i} style={{ position: 'absolute', left: x * cs, top: y * cs, width: cs, height: cs, backgroundColor: st.wall, borderTopWidth: 2, borderLeftWidth: 2, borderBottomWidth: 2, borderRightWidth: 2, borderTopColor: st.wallLight, borderLeftColor: st.wallLight, borderBottomColor: st.wallDark, borderRightColor: st.wallDark, borderRadius: 2 }} />;
        if ((x + y) % 2) return <View key={i} style={{ position: 'absolute', left: x * cs, top: y * cs, width: cs, height: cs, backgroundColor: st.floorAlt }} />;
        return null;
      })}
      <View style={{ position: 'absolute', left: 3 * cs + 2, top: 3 * cs + 2, width: cs - 4, height: cs - 4, borderRadius: cs, backgroundColor: '#1A0F08', borderWidth: 2, borderColor: C.gold }} />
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
  tag: { borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3 },
  tagOn: { backgroundColor: C.accent },
  tagOpen: { backgroundColor: '#DCEBFF' },
  tagLocked: { backgroundColor: '#E8EEF6' },
  tagText: { fontFamily: FONT.bold, fontSize: 12, color: C.ink },
  mini: { width: 64 + 8, height: 64 + 8, borderWidth: 4, borderRadius: 10, overflow: 'hidden' },
});

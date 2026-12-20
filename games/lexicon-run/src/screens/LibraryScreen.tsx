import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Tile } from '../components/Tile';
import { IconBtn, Screen } from '../components/ui';
import { VALUE } from '../engine/lexicon';
import { play, vibrate } from '../sound';
import { chooseLibrary, chooseTileSet, libraryOpen, tileSetOpen, useSave } from '../store';
import { C, FONT, LIBRARIES, TILE_SETS } from '../theme';

/** The library: tile sets (opened by words played) and rooms (opened by the best floor reached). */
export function LibraryScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;

  const pick = (fn: () => void) => {
    play('coin');
    vibrate.tap();
    fn();
  };

  const card = (key: string, name: string, open: boolean, lockText: string, on: boolean, onPress: () => void, picture: React.ReactNode) => (
    <Pressable
      key={key}
      accessibilityRole="button"
      accessibilityLabel={open ? `${name}${on ? ', in use' : ''}` : `${name}, locked: ${lockText}`}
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
        <Text style={[styles.tagText, on && { color: '#FFFFFF' }]} numberOfLines={1}>
          {on ? '✓ In use' : open ? 'Use' : `🔒 ${lockText}`}
        </Text>
      </View>
    </Pressable>
  );

  const lists = (
    <View style={{ gap: 10 }}>
      <Text style={styles.head}>Tile sets · {save.words} words played</Text>
      <View style={styles.grid}>
        {TILE_SETS.map((t, i) =>
          card(
            t.name,
            t.name,
            tileSetOpen(save, t.words),
            `${t.words} words`,
            save.tileSet === i,
            () => chooseTileSet(i),
            <View style={{ flexDirection: 'row', gap: 3 }}>
              <Tile ch="a" value={VALUE.a} size={30} set={i} />
              <Tile ch="z" value={VALUE.z} size={30} set={i} />
            </View>,
          ),
        )}
      </View>
      <Text style={styles.head}>Rooms · best floor {save.bestFloor}</Text>
      <View style={styles.grid}>
        {LIBRARIES.map((l, i) =>
          card(
            l.name,
            l.name,
            libraryOpen(save, l.floor),
            `floor ${l.floor}`,
            save.library === i,
            () => chooseLibrary(i),
            <View style={styles.swatch}>
              <LinearGradient colors={[l.top, l.bottom]} style={StyleSheet.absoluteFill} />
              <View style={styles.books}>
                {['#C0504D', '#6C3FD1', '#E8A33D', '#1F9D6B', '#4A7BD0'].map((c, k) => (
                  <View key={k} style={{ width: 7, height: 14 + ((k * 7) % 10), backgroundColor: c, borderRadius: 2, opacity: 0.8 }} />
                ))}
              </View>
              <View style={styles.swShelf} />
            </View>,
          ),
        )}
      </View>
    </View>
  );

  // the preview: the word LEXICON in the chosen tile set
  const preview = (
    <View style={styles.preview}>
      {'library'.split('').map((ch, i) => (
        <Tile key={i} ch={ch} value={VALUE[ch]} size={wide ? 34 : Math.min(40, (width - 80) / 7)} />
      ))}
    </View>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <Text style={styles.title}>Library</Text>
        <View style={{ width: 52 }} />
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 16, marginTop: 8 }}>
          <View style={{ flex: 0.8, alignItems: 'center', justifyContent: 'center' }}>{preview}</View>
          <ScrollView style={{ flex: 1.2 }} contentContainerStyle={{ paddingBottom: 12 }}>
            {lists}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ gap: 12, paddingVertical: 10 }}>
          {preview}
          <Text style={styles.hint}>Play words to open new tile sets. Climb higher to open new rooms.</Text>
          {lists}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  hint: { fontFamily: FONT.body, fontSize: 13, color: C.soft, textAlign: 'center' },
  head: { fontFamily: FONT.bold, fontSize: 13, color: C.accentDark, letterSpacing: 1.5, textTransform: 'uppercase' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { flexGrow: 1, flexBasis: 96, maxWidth: 140, alignItems: 'center', gap: 4, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 10, borderWidth: 1, borderColor: 'rgba(60,40,90,0.1)', boxShadow: '0 3px 0 rgba(60,40,90,0.14)' },
  cardOn: { borderColor: C.accent, borderWidth: 2.5 },
  pic: { height: 60, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONT.bold, fontSize: 13, color: C.ink },
  tag: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  tagOn: { backgroundColor: C.accent },
  tagOpen: { backgroundColor: '#EDE4FF' },
  tagLocked: { backgroundColor: '#F1ECE2' },
  tagText: { fontFamily: FONT.bold, fontSize: 11, color: C.ink },
  swatch: { width: 72, height: 54, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(60,40,90,0.2)', justifyContent: 'flex-end' },
  books: { flexDirection: 'row', gap: 3, alignItems: 'flex-end', paddingHorizontal: 10 },
  swShelf: { height: 6, backgroundColor: '#A8743E' },
  preview: { flexDirection: 'row', gap: 4, justifyContent: 'center', paddingVertical: 8 },
});

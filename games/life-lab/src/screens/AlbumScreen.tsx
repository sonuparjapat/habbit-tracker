import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DemoDish } from '../components/DemoDish';
import { Cards } from '../components/DishView';
import type { Card } from '../components/paint';
import { IconBtn, Screen } from '../components/ui';
import { ALBUM } from '../engine/creatures';
import { play, vibrate } from '../sound';
import { chooseSkin, totalStars, useSave } from '../store';
import { C, FONT, SKINS, VIRUSES } from '../theme';

const GAP = 8;
const CARD = 122; // height of a card
const PIC = 62; // the picture on it

/** Your collection: creatures you discovered, families of cells opened with stars, and beaten viruses. */
export function AlbumScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width > height;
  const stars = totalStars(save);
  const [show, setShow] = useState(() => Math.max(0, ALBUM.findIndex((c) => save.creatures.includes(c.name))));
  const beaten = VIRUSES.map((_, i) => Object.keys(save.stars).filter((n) => Number(n) % 10 === 0 && (Number(n) / 10 - 1) % VIRUSES.length === i).length);
  const beatenKey = beaten.map((b) => (b ? 1 : 0)).join('');
  const size = Math.floor(wide ? Math.min(width * 0.32, height * 0.6) : Math.min(210, height * 0.27));
  const room = Math.floor(width - insets.left - insets.right - 32 - (wide ? size + 14 : 0));
  const cols = Math.max(3, Math.floor((room + GAP) / (100 + GAP)));
  const cw = Math.floor((room - GAP * (cols - 1)) / cols);
  const high = (n: number) => Math.ceil(n / cols) * (CARD + GAP);
  const cards = useMemo(() => {
    const at = (i: number) => ({ x: (i % cols) * (cw + GAP) + cw / 2, y: Math.floor(i / cols) * (CARD + GAP) + 8 + PIC / 2 });
    return {
      creatures: ALBUM.map((a, i): Card => ({ ...at(i), kind: 'creature', on: save.creatures.includes(a.name), skin: save.skin, rows: a.rows })),
      skins: SKINS.map((s, i): Card => ({ ...at(i), kind: 'skin', on: stars >= s.stars, skin: i })),
      viruses: [...beatenKey].map((b, i): Card => ({ ...at(i), kind: 'virus', on: b === '1', skin: 0 })),
    };
  }, [cols, cw, save.creatures, save.skin, stars, beatenKey]);
  const known = save.creatures.includes(ALBUM[show].name);
  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.title}>Collection</Text>
          <Text style={styles.sub}>
            {save.creatures.length} of {ALBUM.length} creatures · <Text style={{ color: C.gold }}>★</Text> {stars}
          </Text>
        </View>
        <View style={{ width: 50 }} />
      </View>
      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', gap: 12, marginTop: 8 }}>
        <View style={{ alignItems: 'center', justifyContent: 'center', gap: 4, width: wide ? size : undefined }}>
          <DemoDish key={`${show}${known}`} rows={known ? ALBUM[show].rows : ['.']} size={size} skin={save.skin} squares={8} days={12} />
          <Text style={styles.name}>{known ? ALBUM[show].name : 'Not found yet'}</Text>
          <Text style={styles.sub}>{known ? ALBUM[show].about : 'Leave this shape alone in a dish, or try it in the free lab.'}</Text>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12, gap: 10 }}>
          <Text style={styles.head}>Creatures</Text>
          <View style={styles.grid}>
            {ALBUM.map((a, i) => {
              const on = save.creatures.includes(a.name);
              return (
                <Tile key={a.name} width={cw} picked={show === i} label={on ? a.name : 'Creature not found yet'} name={on ? a.name : '???'} tag={on ? 'Found' : 'Hidden'} good={on} onPress={() => setShow(i)} />
              );
            })}
            <Cards cards={cards.creatures} size={56} width={room} height={high(ALBUM.length)} />
          </View>
          <Text style={styles.head}>Your cells</Text>
          <View style={styles.grid}>
            {SKINS.map((s, i) => {
              const open = stars >= s.stars;
              const on = save.skin === i;
              return <Tile key={s.name} width={cw} picked={on} label={open ? `${s.name}${on ? ', in use' : ''}` : `${s.name}, opens at ${s.stars} stars`} name={s.name} tag={on ? '✓ In use' : open ? 'Use' : `★ ${s.stars}`} good={on} onPress={() => chooseSkin(i)} />;
            })}
            <Cards cards={cards.skins} size={58} width={room} height={high(SKINS.length)} />
          </View>
          <Text style={styles.head}>Beaten viruses</Text>
          <View style={styles.grid}>
            {VIRUSES.map((v, i) => (
              <Tile key={v} width={cw} label={beaten[i] ? `${v}, beaten ${beaten[i]} times` : `A virus waits at level ${(i + 1) * 10}`} name={beaten[i] ? v : '???'} tag={beaten[i] ? `Beaten ×${beaten[i]}` : `Level ${(i + 1) * 10}`} good={!!beaten[i]} />
            ))}
            <Cards cards={cards.viruses} size={58} width={room} height={high(VIRUSES.length)} />
          </View>
        </ScrollView>
      </View>
    </Screen>
  );
}
function Tile({ width, name, tag, label, good, picked, onPress }: { width: number; name: string; tag: string; label: string; good?: boolean; picked?: boolean; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : 'text'}
      accessibilityLabel={label}
      disabled={!onPress}
      onPress={() => {
        play('tap');
        vibrate.tap();
        onPress?.();
      }}
      style={({ pressed }) => [styles.card, { width, transform: [{ scale: pressed ? 0.96 : 1 }] }, picked && styles.cardOn]}>
      <View style={{ height: PIC }} />
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
      <Text style={[styles.tag, good && styles.tagOn]} numberOfLines={1}>
        {tag}
      </Text>
    </Pressable>
  );
}
const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  sub: { fontFamily: FONT.semi, fontSize: 13.5, color: C.soft, textAlign: 'center' },
  head: { fontFamily: FONT.bold, fontSize: 13, color: C.lime, letterSpacing: 1.5, textTransform: 'uppercase' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: GAP },
  card: { height: CARD, alignItems: 'center', gap: 3, backgroundColor: C.card, borderRadius: 18, padding: 7, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', boxShadow: '0 3px 0 rgba(0,0,0,0.35)' },
  cardOn: { borderColor: C.lime, borderWidth: 2.5, padding: 5.5 },
  name: { fontFamily: FONT.bold, fontSize: 14, lineHeight: 20, color: C.ink },
  tag: { fontFamily: FONT.bold, fontSize: 11, color: C.ink, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  tagOn: { backgroundColor: C.accentDark, color: '#FFFFFF' },
});

import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DemoPaper } from '../components/DemoPaper';
import { Shelf } from '../components/PaperView';
import { IconBtn, Screen } from '../components/ui';
import { levelFor } from '../engine/levels';
import { play, vibrate } from '../sound';
import { beastsOf, choosePaper, totalStars, useSave } from '../store';
import { ANIMALS, C, FONT, PAPERS } from '../theme';

const GAP = 8;
const CARD = 126; // height of a card
const PIC = 66; // the picture on it

/** Your collection: papers opened with stars, and the origami beasts you have tamed. */
export function PapersScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width > height;
  const stars = totalStars(save);
  const tamed = beastsOf(save);
  const [trying, setTrying] = useState(-1); // a locked paper being looked at
  const sample = useMemo(() => levelFor(2).rounds[0].paper, []);
  const size = Math.floor(wide ? Math.min(width * 0.3, height * 0.6) : Math.min(210, height * 0.25));
  // the cards sit in a fixed grid, so one canvas can draw all their pictures
  const room = Math.floor(width - insets.left - insets.right - 32 - (wide ? size + 14 : 0));
  const cols = Math.max(2, Math.floor((room + GAP) / (100 + GAP)));
  const cw = Math.floor((room - GAP * (cols - 1)) / cols);
  const tamedKey = tamed.map((t) => (t ? 1 : 0)).join('');
  const spots = useMemo(() => {
    const at = (i: number, on: boolean) => ({ x: (i % cols) * (cw + GAP) + cw / 2, y: Math.floor(i / cols) * (CARD + GAP) + 9 + PIC / 2, on });
    const high = (n: number) => Math.ceil(n / cols) * (CARD + GAP);
    return { papers: PAPERS.map((_, i) => at(i, true)), papersH: high(PAPERS.length), beasts: [...tamedKey].map((t, i) => at(i, t === '1')), beastsH: high(ANIMALS.length) };
  }, [cols, cw, tamedKey]);
  const shown = trying >= 0 ? trying : save.paper;
  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.title}>Collection</Text>
          <Text style={styles.sub}>
            <Text style={{ color: C.gold }}>★</Text> {stars} stars
          </Text>
        </View>
        <View style={{ width: 50 }} />
      </View>
      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', gap: 14, marginTop: 8 }}>
        <View style={{ alignItems: 'center', justifyContent: 'center', gap: 6 }}>
          <DemoPaper size={size} paper={shown} level={16} />
          <Text style={styles.sub}>{trying >= 0 ? `${PAPERS[trying].name}: ${PAPERS[trying].stars - stars} more stars to open it` : PAPERS[shown].name}</Text>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12, gap: 10 }}>
          <Text style={styles.head}>Papers</Text>
          <View style={styles.grid}>
            {PAPERS.map((p, i) => {
              const open = stars >= p.stars, on = save.paper === i;
              return (
                <Pressable
                  key={p.name}
                  accessibilityRole="button"
                  accessibilityLabel={open ? `${p.name}${on ? ', in use' : ''}` : `${p.name}, opens at ${p.stars} stars`}
                  onPress={() => {
                    play(open ? 'fold' : 'tap');
                    vibrate.tap();
                    setTrying(open ? -1 : i);
                    if (open) choosePaper(i);
                  }}
                  style={({ pressed }) => [styles.card, { width: cw }, on && styles.cardOn, trying === i && { borderColor: C.gold, borderWidth: 2.5, padding: 6.5 }, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
                  <View style={{ height: PIC }} />
                  <Text style={styles.name} numberOfLines={1}>
                    {p.name}
                  </Text>
                  <Text style={[styles.tag, on && styles.tagOn]}>{on ? '✓ In use' : open ? 'Use' : `★ ${p.stars}`}</Text>
                </Pressable>
              );
            })}
            <Shelf built={sample} kind="papers" spots={spots.papers} size={56} width={room} height={spots.papersH} />
          </View>
          <Text style={styles.head}>Origami beasts</Text>
          <View style={styles.grid}>
            {ANIMALS.map((a, i) => (
              <View key={a} style={[styles.card, { width: cw }]} accessible accessibilityLabel={tamed[i] ? `${a}, tamed ${tamed[i]} times` : `${a}, waits at level ${(i + 1) * 10}`}>
                <View style={{ height: PIC }} />
                <Text style={styles.name}>{tamed[i] ? a : '???'}</Text>
                <Text style={[styles.tag, !!tamed[i] && styles.tagOn]}>{tamed[i] ? `Tamed ×${tamed[i]}` : `Level ${(i + 1) * 10}`}</Text>
              </View>
            ))}
            <Shelf built={sample} kind="beasts" spots={spots.beasts} size={58} width={room} height={spots.beastsH} />
          </View>
        </ScrollView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  sub: { fontFamily: FONT.semi, fontSize: 14, color: C.soft, textAlign: 'center' },
  head: { fontFamily: FONT.bold, fontSize: 13, color: C.lime, letterSpacing: 1.5, textTransform: 'uppercase' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { height: 126, alignItems: 'center', gap: 4, backgroundColor: C.card, borderRadius: 18, padding: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', boxShadow: '0 3px 0 rgba(0,0,0,0.35)' },
  cardOn: { borderColor: C.lime, borderWidth: 2.5, padding: 6.5 },
  name: { fontFamily: FONT.bold, fontSize: 13, color: C.ink },
  tag: { fontFamily: FONT.bold, fontSize: 11, color: C.ink, borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  tagOn: { backgroundColor: C.accentDark, color: '#FFFFFF' },
});

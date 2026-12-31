import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Grid } from '../components/Grid';
import { IconBtn, Screen, TurnBtn } from '../components/ui';
import { emptyMarks, trainingCase, truth } from '../engine/alibi';
import { DESK_ART } from '../pictures';
import { play, vibrate } from '../sound';
import { chooseDesk, choosePen, totalStars, useSave } from '../store';
import { C, DESKS, FONT, PENS } from '../theme';

const CASE = trainingCase();
// a half-solved little grid, to show off the chosen desk and pen
const PREVIEW = (() => {
  const m = emptyMarks(CASE.n);
  (['sr', 'st'] as const).forEach((g) => m[g].forEach((_, i) => (m[g][i] = truth(CASE, g, Math.floor(i / CASE.n), i % CASE.n))));
  return m;
})();

/** Which part of each desk picture the small cards show: its lamp and what stands beside it. */
const DESK_X = [-52, -122, -122, -122, -122, -122];

/** The detective's office: desks (background and paper) and pens (how ✓ and ✕ look), opened with stars. */
export function OfficeScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const stars = totalStars(save);
  const [look, setLook] = useState<{ desk: number; pen: number } | null>(null); // a locked one being previewed
  const desk = look?.desk ?? save.desk;
  const pen = look?.pen ?? save.pen;

  const card = (key: string, name: string, need: number, on: boolean, choose: () => void, preview: () => void, picture: React.ReactNode) => {
    const open = stars >= need;
    return (
      <Pressable
        key={key}
        accessibilityRole="button"
        accessibilityLabel={open ? `${name}${on ? ', in use' : ''}` : `${name}, locked: collect ${need} stars`}
        onPress={() => {
          play('tap');
          vibrate.tap();
          if (open) {
            setLook(null);
            choose();
          } else preview();
        }}
        style={({ pressed }) => [styles.card, on && styles.cardOn, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
        <View style={[styles.pic, !open && { opacity: 0.45 }]} pointerEvents="none">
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
      <Text style={styles.head}>Desks</Text>
      <View style={styles.grid}>
        {DESKS.map((d, i) =>
          card(
            d.name,
            d.name,
            d.stars,
            save.desk === i && !look,
            () => chooseDesk(i),
            () => setLook({ desk: i, pen: save.pen }),
            <View style={[styles.swatch, { backgroundColor: d.top }]}>
              <Image source={DESK_ART[i]} style={[styles.deskPic, { left: DESK_X[i] }]} />
            </View>,
          ),
        )}
      </View>
      <Text style={styles.head}>Pens</Text>
      <View style={styles.grid}>
        {PENS.map((p, i) =>
          card(
            p.name,
            p.name,
            p.stars,
            save.pen === i && !look,
            () => choosePen(i),
            () => setLook({ desk: save.desk, pen: i }),
            <View style={styles.marks}>
              <Text style={[styles.mark, { color: p.yes }]}>{p.yesMark}</Text>
              <Text style={[styles.mark, { color: p.no, fontSize: 22 }]}>{p.noMark}</Text>
            </View>,
          ),
        )}
      </View>
    </View>
  );

  const preview = (
    <View style={styles.previewWrap}>
      <Grid c={CASE} marks={PREVIEW} hint={null} size={wide ? 26 : 32} onTap={() => {}} desk={desk} pen={pen} />
      <Text style={styles.previewText}>{look ? '👀 Preview · collect more stars to open it' : `${DESKS[desk].name} · ${PENS[pen].name}`}</Text>
    </View>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.title}>Office</Text>
          <Text style={styles.sub}>★ {stars} stars collected</Text>
        </View>
        <TurnBtn />
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 16, marginTop: 6 }}>
          <View style={{ flex: 0.8, justifyContent: 'center' }}>{preview}</View>
          <ScrollView style={{ flex: 1.2 }} contentContainerStyle={{ paddingBottom: 12 }}>
            {lists}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ gap: 12, paddingVertical: 10 }}>
          {preview}
          {lists}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  sub: { fontFamily: FONT.semi, fontSize: 13, color: C.soft },
  head: { fontFamily: FONT.bold, fontSize: 13, color: C.accentDark, letterSpacing: 1.5, textTransform: 'uppercase' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: { flexGrow: 1, flexBasis: 96, maxWidth: 140, alignItems: 'center', gap: 4, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 10, borderWidth: 1, borderColor: 'rgba(60,50,40,0.1)', boxShadow: '0 3px 0 rgba(60,50,40,0.15)' },
  cardOn: { borderColor: C.accent, borderWidth: 2.5 },
  pic: { height: 54, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONT.bold, fontSize: 13, color: C.ink },
  tag: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  tagOn: { backgroundColor: C.accent },
  tagOpen: { backgroundColor: '#F6E3E3' },
  tagLocked: { backgroundColor: '#EFE9DF' },
  tagText: { fontFamily: FONT.bold, fontSize: 11, color: C.ink },
  swatch: { width: 70, height: 50, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(60,50,40,0.15)', overflow: 'hidden' },
  deskPic: { position: 'absolute', bottom: 0, width: 375, height: 50 },
  marks: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  mark: { fontFamily: FONT.bold, fontSize: 28 },
  previewWrap: { alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.6)', borderRadius: 20, padding: 12 },
  previewText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
});

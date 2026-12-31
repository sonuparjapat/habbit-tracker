import { useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Cloth, HoopBox, Patch } from '../components/Patch';
import { IconBtn, Screen, TurnBtn } from '../components/ui';
import { CLOTH_ART, WOOD_ART } from '../pictures';
import { play, vibrate } from '../sound';
import { chooseFabricSet, chooseHoop, totalStars, useSave } from '../store';
import { C, FABRIC_SETS, FONT, HOOPS } from '../theme';

// a little quilt to show the chosen fabrics and hoop (0 = empty linen)
const SAMPLE = [
  [1, 2, 3, 0],
  [4, 0, 5, 6],
  [7, 8, 0, 1],
];

/** The sewing basket: fabric sets (patch colours) and hoops (frame and linen), opened with stars. */
export function BasketScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const stars = totalStars(save);
  const [look, setLook] = useState<{ set: number; hoop: number } | null>(null); // a locked one being previewed
  const set = look?.set ?? save.fabricSet;
  const hoop = look?.hoop ?? save.hoop;
  const h = HOOPS[hoop];

  const card = (key: string, name: string, need: number, on: boolean, choose: () => void, preview: () => void, picture: ReactNode) => {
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
      <Text style={styles.head}>Fabrics</Text>
      <View style={styles.grid}>
        {FABRIC_SETS.map((f, i) =>
          card(
            f.name,
            f.name,
            f.stars,
            save.fabricSet === i && !look,
            () => chooseFabricSet(i),
            () => setLook({ set: i, hoop: save.hoop }),
            <View style={styles.swatches}>
              {[1, 3, 5, 7, 2, 4, 6, 8].map((k) => (
                <Patch key={k} size={18} fabric={k} set={i} />
              ))}
            </View>,
          ),
        )}
      </View>
      <Text style={styles.head}>Hoops</Text>
      <View style={styles.grid}>
        {HOOPS.map((x, i) =>
          card(
            x.name,
            x.name,
            x.stars,
            save.hoop === i && !look,
            () => chooseHoop(i),
            () => setLook({ set: save.fabricSet, hoop: i }),
            <View style={[styles.ring, { backgroundColor: x.wood, boxShadow: `0 3px 0 ${x.woodDark}` }]}>
              <Image source={WOOD_ART[i]} style={styles.ringWood} />
              <View style={styles.ringIn}>
                <Image source={CLOTH_ART[i]} style={{ width: 36, height: 36 }} />
              </View>
            </View>,
          ),
        )}
      </View>
    </View>
  );

  const cell = wide ? 30 : 40;
  const preview = (
    <View style={styles.previewWrap}>
      <HoopBox hoop={hoop} frame={12}>
        {SAMPLE.map((r, ri) => (
          <View key={ri} style={{ flexDirection: 'row' }}>
            {r.map((v, ci) => (v ? <Patch key={ci} size={cell} fabric={v} set={set} button={ri === 1 && ci === 3} /> : <Cloth key={ci} size={cell} hoop={hoop} />))}
          </View>
        ))}
      </HoopBox>
      <Text style={styles.previewText}>{look ? '👀 Preview · collect more stars to open it' : `${FABRIC_SETS[set].name} fabrics · ${h.name} hoop`}</Text>
    </View>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.title}>Sewing basket</Text>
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
  card: { flexGrow: 1, flexBasis: 96, maxWidth: 140, alignItems: 'center', gap: 4, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 10, borderWidth: 1, borderColor: 'rgba(60,40,40,0.1)', boxShadow: '0 3px 0 rgba(60,40,40,0.15)' },
  cardOn: { borderColor: C.accent, borderWidth: 2.5 },
  pic: { height: 54, alignItems: 'center', justifyContent: 'center' },
  swatches: { width: 72, flexDirection: 'row', flexWrap: 'wrap' },
  ring: { width: 50, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
  ringWood: { position: 'absolute', left: 0, top: 0, width: 50, height: 50, borderRadius: 25 },
  ringIn: { width: 34, height: 34, borderRadius: 17, overflow: 'hidden' },
  name: { fontFamily: FONT.bold, fontSize: 13, color: C.ink },
  tag: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  tagOn: { backgroundColor: C.accent },
  tagOpen: { backgroundColor: '#F8E1E6' },
  tagLocked: { backgroundColor: '#F1E8DC' },
  tagText: { fontFamily: FONT.bold, fontSize: 11, color: C.ink },
  previewWrap: { alignItems: 'center', gap: 8, backgroundColor: 'rgba(255,255,255,0.6)', borderRadius: 20, padding: 14 },
  previewText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
});

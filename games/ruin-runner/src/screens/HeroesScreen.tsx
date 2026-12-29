import { lazy, Suspense, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Btn, IconBtn, Screen } from '../components/ui';
import type { Look } from '../components/world';
import { loadSkia } from '../skia';
import { play, vibrate } from '../sound';
import { chooseHero, chooseSkin, chooseTrail, totalStars, useSave } from '../store';
import { C, FONT, HEROES, SKINS, TRAILS } from '../theme';

const DemoRun = lazy(() =>
  loadSkia()
    .then(() => import('../components/DemoRun'))
    .then((m) => ({ default: m.DemoRun })),
);

/** A small bust of a hero in their colours, for the cards. */
function Bust({ i, skin }: { i: number; skin: string }) {
  const h = HEROES[i];
  return (
    <View style={{ alignItems: 'center', width: 52, height: 56, justifyContent: 'flex-end' }}>
      <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: skin, alignItems: 'center' }}>
        <View style={{ position: 'absolute', top: -3, width: 32, height: 13, borderTopLeftRadius: 14, borderTopRightRadius: 14, borderRadius: 4, backgroundColor: h.hatColor }} />
        <View style={{ flexDirection: 'row', gap: 7, marginTop: 13 }}>
          <View style={styles.eye} />
          <View style={styles.eye} />
        </View>
      </View>
      <View style={{ width: 44, height: 22, borderTopLeftRadius: 14, borderTopRightRadius: 14, backgroundColor: h.shirt, alignItems: 'center', marginTop: 1 }}>
        <View style={{ width: 8, height: 22, backgroundColor: h.trim }} />
      </View>
    </View>
  );
}

/** Heroes bought with coins, trails opened with stars, and a free choice of skin tone. */
export function HeroesScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const stars = totalStars(save);
  const [look, setLook] = useState<Look | null>(null); // a locked one being tried on
  const shown: Look = look ?? { hero: save.hero, trail: save.trail, skin: save.skin };
  const trying = look && !save.heroes.includes(look.hero) ? look.hero : -1;
  const cost = trying >= 0 ? HEROES[trying].cost : 0;

  const card = (name: string, open: boolean, on: boolean, trial: boolean, lock: string, choose: () => void, tryOn: () => void, picture: ReactNode) => (
    <Pressable
      key={name}
      accessibilityRole="button"
      accessibilityLabel={open ? `${name}${on ? ', in use' : ''}` : `${name}, locked: ${lock}`}
      onPress={() => {
        play('tap');
        vibrate.tap();
        if (open) {
          setLook(null);
          choose();
        } else tryOn();
      }}
      style={({ pressed }) => [styles.card, on && styles.cardOn, trial && { borderColor: C.gold, borderWidth: 2.5 }, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
      <View style={styles.pic} pointerEvents="none">
        {picture}
      </View>
      <Text style={styles.name} numberOfLines={1}>
        {name}
      </Text>
      <View style={[styles.tag, on ? styles.tagOn : open ? styles.tagOpen : styles.tagLocked]}>
        <Text style={[styles.tagText, on && { color: '#FFFFFF' }]}>{on ? '✓ In use' : open ? 'Use' : lock}</Text>
      </View>
    </Pressable>
  );

  const pw = wide ? Math.min(width * 0.34, 300) : Math.min(width - 32, 420);
  const ph = wide ? height * 0.46 : Math.min(230, height * 0.27);
  const preview = (
    <View style={{ width: wide ? pw : undefined, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
      <Suspense fallback={<View style={{ width: pw, height: ph, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.08)' }} />}>
        <DemoRun width={pw} height={ph} show={shown} />
      </Suspense>
      {trying >= 0 ? (
        <Btn
          title={save.coins >= cost ? `Get ${HEROES[trying].name} for ${cost} coins` : `${cost - save.coins} more coins needed`}
          disabled={save.coins < cost}
          onPress={() => {
            if (chooseHero(trying)) {
              play('unlock');
              vibrate.win();
            }
            setLook(null);
          }}
          style={{ alignSelf: 'stretch' }}
        />
      ) : (
        <Text style={styles.previewText}>{look ? 'Trying it on: collect more stars to keep it' : `${HEROES[shown.hero].name} · ${TRAILS[shown.trail].name} trail`}</Text>
      )}
    </View>
  );
  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.title}>Heroes</Text>
          <Text style={styles.sub}>
            <Text style={{ color: C.accentLight }}>●</Text> {save.coins} coins   <Text style={{ color: C.gold }}>★</Text> {stars} stars
          </Text>
        </View>
        <View style={{ width: 50 }} />
      </View>
      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', gap: 14, marginTop: 8 }}>
        {preview}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12, gap: 10 }}>
          <Text style={styles.head}>Heroes</Text>
          <View style={styles.grid}>
            {HEROES.map((h, i) => card(h.name, save.heroes.includes(i), save.hero === i && !look, look?.hero === i, `● ${h.cost}`, () => chooseHero(i), () => setLook({ ...shown, hero: i }), <Bust i={i} skin={SKINS[save.skin]} />))}
          </View>
          <Text style={styles.head}>Trails</Text>
          <View style={styles.grid}>
            {TRAILS.map((x, i) =>
              card(
                x.name,
                stars >= x.stars,
                save.trail === i && !look,
                look?.trail === i && save.trail !== i,
                `★ ${x.stars}`,
                () => chooseTrail(i),
                () => setLook({ hero: save.hero, skin: save.skin, trail: i }),
                <View style={{ flexDirection: 'row', gap: 3, alignItems: 'center' }}>
                  {[0, 1, 2, 3, 4].map((q) => (
                    <View key={q} style={{ width: 13 - q * 1.6, height: 13 - q * 1.6, borderRadius: 7, backgroundColor: x.colors[q % x.colors.length] }} />
                  ))}
                </View>,
              ),
            )}
          </View>
          <Text style={styles.head}>Skin tone</Text>
          <View style={[styles.grid, { gap: 12 }]}>
            {SKINS.map((s, i) => (
              <Pressable
                key={s}
                accessibilityRole="button"
                accessibilityLabel={`Skin tone ${i + 1}${save.skin === i ? ', in use' : ''}`}
                onPress={() => {
                  play('tap');
                  vibrate.tap();
                  setLook(null);
                  chooseSkin(i);
                }}
                style={[styles.skin, { backgroundColor: s }, save.skin === i && styles.skinOn]}
              />
            ))}
          </View>
        </ScrollView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  sub: { fontFamily: FONT.semi, fontSize: 13, color: C.soft },
  head: { fontFamily: FONT.bold, fontSize: 13, color: C.lime, letterSpacing: 1.5, textTransform: 'uppercase' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  card: { flexGrow: 1, flexBasis: 92, maxWidth: 128, alignItems: 'center', gap: 4, backgroundColor: C.card, borderRadius: 18, padding: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', boxShadow: '0 3px 0 rgba(0,0,0,0.35)' },
  cardOn: { borderColor: C.lime, borderWidth: 2.5 },
  pic: { height: 58, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONT.bold, fontSize: 13, color: C.ink },
  tag: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  tagOn: { backgroundColor: C.accentDark },
  tagOpen: { backgroundColor: 'rgba(92,242,208,0.22)' },
  tagLocked: { backgroundColor: 'rgba(255,255,255,0.1)' },
  tagText: { fontFamily: FONT.bold, fontSize: 11, color: C.ink },
  skin: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: 'rgba(255,255,255,0.25)' },
  skinOn: { borderColor: C.lime, borderWidth: 4, boxShadow: '0 0 10px rgba(92,242,208,0.6)' },
  eye: { width: 4, height: 5, borderRadius: 2, backgroundColor: '#1A1420' },
  previewText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
});

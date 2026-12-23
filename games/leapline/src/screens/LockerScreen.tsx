import { lazy, Suspense, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { IconBtn, Screen } from '../components/ui';
import type { Look } from '../components/world';
import { loadSkia } from '../skia';
import { play, vibrate } from '../sound';
import { chooseOutfit, chooseSkin, chooseTrail, totalStars, useSave } from '../store';
import { C, FONT, OUTFITS, SKINS, TRAILS } from '../theme';

const DemoRun = lazy(() =>
  loadSkia()
    .then(() => import('../components/DemoRun'))
    .then((m) => ({ default: m.DemoRun })),
);

/** A tiny runner made of blocks in an outfit's colours, for the outfit cards. */
function Swatch({ i }: { i: number }) {
  const o = OUTFITS[i];
  return (
    <View style={{ alignItems: 'center', width: 40, height: 52 }}>
      <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: '#E8B48C', borderTopWidth: 4, borderColor: o.band }} />
      <View style={{ width: 22, height: 18, borderRadius: 6, backgroundColor: o.shirt, marginTop: 2, alignItems: 'center' }}>
        <View style={{ width: 4, height: 18, backgroundColor: o.stripe }} />
      </View>
      <View style={{ width: 22, height: 8, borderRadius: 3, backgroundColor: o.shorts }} />
      <View style={{ flexDirection: 'row', gap: 6, marginTop: 2 }}>
        <View style={{ width: 9, height: 5, borderRadius: 2, backgroundColor: o.shoes }} />
        <View style={{ width: 9, height: 5, borderRadius: 2, backgroundColor: o.shoes }} />
      </View>
    </View>
  );
}

/** The locker room: outfits and trails earned with stars, and the runner's skin tone (all free). */
export function LockerScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const stars = totalStars(save);
  const [look, setLook] = useState<Look | null>(null); // a locked one being tried on
  const shown: Look = look ?? { outfit: save.outfit, trail: save.trail, skin: save.skin };

  const card = (key: string, name: string, need: number, on: boolean, choose: () => void, tryOn: () => void, picture: ReactNode) => {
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
          } else tryOn();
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

  const t = save.totals;
  const pw = Math.min(width * 0.36, 330);
  const ph = Math.min(pw * 0.8, height * 0.5);

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.title}>Locker room</Text>
          <Text style={styles.sub}>★ {stars} stars collected</Text>
        </View>
        <View style={{ width: 50 }} />
      </View>
      <View style={{ flex: 1, flexDirection: 'row', gap: 16, marginTop: 6 }}>
        <View style={{ width: pw, alignItems: 'center', justifyContent: 'center', gap: 8 }}>
          <Suspense fallback={<View style={{ width: pw, height: ph, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.08)' }} />}>
            <DemoRun width={pw} height={ph} locker preview={shown} />
          </Suspense>
          <Text style={styles.previewText}>{look ? '👀 Trying it on · collect more stars to keep it' : `${OUTFITS[shown.outfit].name} · ${TRAILS[shown.trail].name} trail`}</Text>
          <Text style={styles.stats}>
            🦘 {t.jumps} jumps · ⤵️ {t.slides} slides · 🪙 {t.coins} coins · 🏃 {(t.metres / 1000).toFixed(1)} km
          </Text>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12, gap: 10 }}>
          <Text style={styles.head}>Outfits</Text>
          <View style={styles.grid}>{OUTFITS.map((o, i) => card(o.name, o.name, o.stars, save.outfit === i && !look, () => chooseOutfit(i), () => setLook({ ...shown, outfit: i }), <Swatch i={i} />))}</View>
          <Text style={styles.head}>Trails</Text>
          <View style={styles.grid}>
            {TRAILS.map((x, i) =>
              card(
                x.name,
                x.name,
                x.stars,
                save.trail === i && !look,
                () => chooseTrail(i),
                () => setLook({ ...shown, trail: i }),
                <View style={{ flexDirection: 'row', gap: 3, alignItems: 'center' }}>
                  {[0, 1, 2, 3, 4].map((q) => (
                    <View key={q} style={{ width: 12 - q * 1.5, height: 12 - q * 1.5, borderRadius: 6, backgroundColor: x.kind === 'dust' ? 'rgba(255,255,255,0.75)' : x.colors[q % x.colors.length], opacity: 1 - q * 0.15 }} />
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
  pic: { height: 54, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONT.bold, fontSize: 13, color: C.ink },
  tag: { borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  tagOn: { backgroundColor: C.accentDark },
  tagOpen: { backgroundColor: 'rgba(184,242,63,0.22)' },
  tagLocked: { backgroundColor: 'rgba(255,255,255,0.1)' },
  tagText: { fontFamily: FONT.bold, fontSize: 11, color: C.ink },
  skin: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, borderColor: 'rgba(255,255,255,0.25)' },
  skinOn: { borderColor: C.lime, borderWidth: 4, boxShadow: '0 0 10px rgba(184,242,63,0.6)' },
  previewText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  stats: { fontFamily: FONT.body, fontSize: 12, color: C.soft, textAlign: 'center' },
});

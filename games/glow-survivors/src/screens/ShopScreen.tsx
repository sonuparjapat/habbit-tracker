import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { HeroOrb } from '../components/HeroOrb';
import { IconBtn, Screen } from '../components/ui';
import { META_MAX, META_NAMES, metaCost, type Meta } from '../engine/glow';
import { HERO_ART } from '../pictures';
import { play, vibrate } from '../sound';
import { buyMeta, glowOpen, selectGlow, useSave } from '../store';
import { C, FONT, WORLDS } from '../theme';

const META_ICON: Record<keyof Meta, string> = { health: '♥', damage: '✦', speed: '»', magnet: '◎', head: '⬆' };

/** Spend coins on permanent upgrades (they apply to every run) and pick the hero's glow. */
export function ShopScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;

  const glows = (
    <View style={styles.panel}>
      <LinearGradient colors={['#2B2160', '#141236']} style={StyleSheet.absoluteFill} />
      <Text style={styles.head}>Hero glow</Text>
      <View style={{ alignItems: 'center' }}>
        <HeroOrb look={save.glow} size={wide ? 130 : 150} />
        <Text style={styles.glowName}>{WORLDS[save.glow]?.name ?? 'Violet Rift'}</Text>
      </View>
      <View style={styles.swatches}>
        {WORLDS.map((wd, i) => {
          const open = glowOpen(save, i);
          const on = save.glow === i;
          return (
            <Pressable
              key={wd.name}
              accessibilityRole="button"
              accessibilityLabel={open ? `${wd.name} glow${on ? ', wearing' : ''}` : `${wd.name} glow, locked: clear world ${i}`}
              disabled={!open || on}
              onPress={() => {
                if (selectGlow(i)) {
                  play('levelup');
                  vibrate.tap();
                }
              }}
              style={[styles.swatch, on && { borderColor: '#FFFFFF', borderWidth: 3 }, !open && { opacity: 0.35 }]}>
              <Image source={HERO_ART[i]} style={styles.swatchIn} />
              {!open ? <Text style={styles.swatchLock}>🔒</Text> : null}
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.hint}>Clear a world (every 12th night) to earn its glow.</Text>
    </View>
  );

  const powers = (
    <View style={{ gap: 10 }}>
      <Text style={styles.head}>Power · stays forever</Text>
      {(Object.keys(META_MAX) as (keyof Meta)[]).map((k) => {
        const level = save.meta[k];
        const max = META_MAX[k];
        const full = level >= max;
        const cost = full ? 0 : metaCost(k, level);
        const can = !full && save.coins >= cost;
        return (
          <View key={k} style={styles.card}>
            <View style={styles.icon}>
              <Text style={styles.iconText}>{META_ICON[k]}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>
                {META_NAMES[k].name} <Text style={styles.lvl}>Lv {level}</Text>
              </Text>
              <Text style={styles.blurb}>{META_NAMES[k].blurb}</Text>
              <View style={styles.pips}>
                {Array.from({ length: max }, (_, i) => (
                  <View key={i} style={[styles.pip, i < level && styles.pipOn]} />
                ))}
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={full ? `${META_NAMES[k].name} is maxed` : `Buy ${META_NAMES[k].name} for ${cost} coins`}
              disabled={!can}
              onPress={() => {
                if (buyMeta(k)) {
                  play('levelup');
                  vibrate.tap();
                }
              }}
              style={({ pressed }) => [styles.buy, { opacity: can ? 1 : 0.45, transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
              <LinearGradient colors={full ? ['#5CF2A6', '#2BB673'] : ['#FFD36B', '#FF9A2E']} style={[StyleSheet.absoluteFill, { borderRadius: 16 }]} />
              <Text style={styles.buyText}>{full ? 'MAX' : `● ${cost}`}</Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <Text style={styles.title}>UPGRADES</Text>
        <View style={styles.coinChip} accessibilityLabel={`${save.coins} coins`}>
          <View style={styles.coin} />
          <Text style={styles.coinText}>{save.coins.toLocaleString()}</Text>
        </View>
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 16, marginTop: 10 }}>
          <View style={{ flex: 0.8 }}>{glows}</View>
          <ScrollView style={{ flex: 1.2 }} contentContainerStyle={{ paddingBottom: 12 }}>
            {powers}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ gap: 14, paddingVertical: 12 }}>
          {glows}
          <Text style={[styles.hint, { marginTop: -4 }]}>Earn coins in every run, win or lose.</Text>
          {powers}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: FONT.bold, fontSize: 22, color: '#FFFFFF', letterSpacing: 3 },
  coinChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(20,18,60,0.75)', borderRadius: 14, paddingHorizontal: 12, height: 36, borderWidth: 1, borderColor: 'rgba(124,108,255,0.3)' },
  coin: { width: 16, height: 16, borderRadius: 8, backgroundColor: C.gold, borderWidth: 2, borderColor: '#E59A00' },
  coinText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
  panel: { borderRadius: 24, overflow: 'hidden', padding: 14, gap: 8, borderWidth: 1, borderColor: 'rgba(124,108,255,0.35)', flexGrow: 1 },
  head: { fontFamily: FONT.bold, fontSize: 13, color: C.gold, letterSpacing: 2, textTransform: 'uppercase' },
  glowName: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 10 },
  swatch: { width: 52, height: 52, borderRadius: 26, borderWidth: 2, borderColor: 'rgba(255,255,255,0.25)', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#14113A' },
  swatchIn: { width: 88, height: 88 },
  swatchLock: { position: 'absolute', fontSize: 15 },
  hint: { fontFamily: FONT.body, fontSize: 12, color: C.soft, textAlign: 'center' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(31,27,74,0.9)', borderRadius: 18, padding: 12, borderWidth: 1, borderColor: C.cardLight },
  icon: { width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(20,214,184,0.12)', borderWidth: 1.5, borderColor: 'rgba(20,214,184,0.5)', alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 22, color: '#5CFFE4', fontFamily: FONT.bold },
  name: { fontFamily: FONT.bold, fontSize: 17, color: '#FFFFFF' },
  lvl: { fontFamily: FONT.semi, fontSize: 13, color: C.hero },
  blurb: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  pips: { flexDirection: 'row', gap: 4, marginTop: 6 },
  pip: { flex: 1, maxWidth: 22, height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.14)' },
  pipOn: { backgroundColor: '#14D6B8', boxShadow: '0 0 6px rgba(20,214,184,0.7)' },
  buy: { borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, minWidth: 84, alignItems: 'center', overflow: 'hidden', boxShadow: '0 4px 0 #A85A0F' },
  buyText: { fontFamily: FONT.bold, fontSize: 16, color: '#2A1000' },
});

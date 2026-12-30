import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { IconBtn, Screen } from '../components/ui';
import { NIGHTS, WORLD_SIZE, isHard, worldOf } from '../engine/glow';
import { TWISTS, twistsOf } from '../engine/twists';
import { ISLAND_ART } from '../pictures';
import { play, vibrate } from '../sound';
import { useSave } from '../store';
import { C, FONT, WORLDS, worldTheme } from '../theme';

const WORLD_COUNT = Math.ceil(NIGHTS / WORLD_SIZE);

/** The night map: 600 nights in worlds of 12. Each world has its own colour and ends with a Hard boss night. */
export function NightsScreen({ onBack, onPlay }: { onBack: () => void; onPlay: (night: number) => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const cleared = Math.min(NIGHTS, save.unlocked - 1);
  const [world, setWorld] = useState(worldOf(Math.min(NIGHTS, save.unlocked)));
  const theme = worldTheme(world);
  const first = world * WORLD_SIZE + 1;
  const nights = Array.from({ length: WORLD_SIZE }, (_, i) => first + i).filter((n) => n <= NIGHTS);
  const worldStars = nights.reduce((a, n) => a + (save.stars[String(n)] ?? 0), 0);
  const glowIndex = world + 1; // clearing this world earns this glow
  const go = (d: number) => {
    play('tap');
    vibrate.tap();
    setWorld((w) => Math.max(0, Math.min(WORLD_COUNT - 1, w + d)));
  };
  const node = (wide ? Math.min(78, (width - 120) / 6 - 12) : Math.min(78, (width - 60) / 4 - 12)) | 0;

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center' }}>
          <Text style={styles.title}>Night map</Text>
          <Text style={styles.sub}>
            {cleared} of {NIGHTS} cleared
          </Text>
        </View>
        <View style={{ width: 52 }} />
      </View>

      {/* the world, with arrows to the previous and next ones */}
      <View style={[styles.worldBar, { borderColor: theme.glow }]}>
        <LinearGradient colors={[theme.neb[0], '#15123A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <IconBtn icon="‹" label="Previous world" onPress={() => go(-1)} disabled={world === 0} />
        <Animated.View key={world} entering={FadeIn.duration(250)} style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.worldName}>
            World {world + 1} · <Text style={{ color: theme.glow }}>{theme.name}</Text>
          </Text>
          <Text style={styles.worldSub}>
            ★ {worldStars}/{nights.length * 3}
            {glowIndex < WORLDS.length ? `  ·  clear it to earn the ${WORLDS[glowIndex].name} glow` : ''}
          </Text>
        </Animated.View>
        <IconBtn icon="›" label="Next world" onPress={() => go(1)} disabled={world >= WORLD_COUNT - 1} />
      </View>

      <ScrollView contentContainerStyle={styles.grid}>
        {nights.map((n) => {
          const locked = n > save.unlocked;
          const current = n === save.unlocked;
          const stars = save.stars[String(n)] ?? 0;
          const hard = isHard(n);
          const tw = twistsOf(n);
          return (
            <Pressable
              key={n}
              disabled={locked}
              accessibilityRole="button"
              accessibilityLabel={`Night ${n}${hard ? ', hard' : ''}${tw.length ? `, ${tw.map((t) => TWISTS[t].name).join(' and ')}` : ''}${locked ? ', locked' : `, ${stars} stars`}`}
              onPress={() => {
                play('tap');
                vibrate.tap();
                onPlay(n);
              }}
              style={({ pressed }) => [{ width: node + 12, alignItems: 'center', gap: 3, transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
              <View
                style={[
                  styles.node,
                  { width: node, height: node, borderRadius: node / 2, borderColor: hard ? C.bad : theme.glow },
                  locked && styles.nodeLocked,
                  current && { borderWidth: 3, boxShadow: `0 0 18px ${theme.glow}` },
                  !locked && !current && stars > 0 && { backgroundColor: `${theme.neb[0]}` },
                ]}>
                {current ? <LinearGradient colors={[theme.glow, theme.neb[0]]} style={[StyleSheet.absoluteFill, { borderRadius: node / 2, opacity: 0.55 }]} /> : null}
                {locked ? <Text style={styles.lock}>🔒</Text> : <Text style={styles.num}>{n}</Text>}
                {hard && !locked ? <Text style={styles.skull}>☠</Text> : null}
                {tw.length ? <Text style={[styles.badge, locked && { opacity: 0.6 }]}>{tw.map((t) => TWISTS[t].icon).join('')}</Text> : null}
              </View>
              <Text style={styles.stars}>{locked ? (hard ? 'HARD' : ' ') : '★'.repeat(stars) + '☆'.repeat(3 - stars)}</Text>
            </Pressable>
          );
        })}
        {wide ? null : <Image source={ISLAND_ART[world % WORLDS.length]} style={{ width: Math.min(340, width - 32), height: Math.min(340, width - 32) / 2 }} accessible={false} />}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: FONT.bold, fontSize: 22, color: '#FFFFFF', letterSpacing: 1 },
  sub: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  worldBar: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, padding: 8, borderRadius: 22, borderWidth: 1.5, overflow: 'hidden' },
  worldName: { fontFamily: FONT.bold, fontSize: 18, color: '#FFFFFF', textAlign: 'center' },
  worldSub: { fontFamily: FONT.body, fontSize: 12, color: '#DCD8FF', textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, paddingTop: 16, paddingBottom: 40 },
  node: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, backgroundColor: 'rgba(31,27,74,0.9)', overflow: 'hidden' },
  nodeLocked: { borderColor: 'rgba(255,255,255,0.12)', backgroundColor: 'rgba(255,255,255,0.04)' },
  num: { fontFamily: FONT.bold, fontSize: 22, color: '#FFFFFF' },
  lock: { fontSize: 18, opacity: 0.7 },
  badge: { position: 'absolute', top: 5, fontSize: 12 },
  skull: { position: 'absolute', bottom: 4, fontSize: 12, color: C.bad },
  stars: { fontFamily: FONT.bold, fontSize: 13, color: C.gold, letterSpacing: 1 },
});

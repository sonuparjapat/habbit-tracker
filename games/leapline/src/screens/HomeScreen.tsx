import { lazy, Suspense } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight } from 'react-native-reanimated';
import { IconBtn, Screen } from '../components/ui';
import { LEVELS } from '../engine/run';
import { loadSkia } from '../skia';
import { play, vibrate } from '../sound';
import { dailyDone, doneCount, totalStars, useSave } from '../store';
import { C, FONT, UNLOCKS } from '../theme';

const DemoRun = lazy(() =>
  loadSkia()
    .then(() => import('../components/DemoRun'))
    .then((m) => ({ default: m.DemoRun })),
);

type Props = { onPlay: (num: number) => void; onLevels: () => void; onDaily: () => void; onEndless: () => void; onLocker: () => void; onSettings: () => void; onLearn: () => void };

/** A compact menu tile with an icon, a name and a line under it. */
function MenuTile({ icon, title, sub, onPress, hot, label }: { icon: string; title: string; sub: string; onPress: () => void; hot?: boolean; label: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        play('tap');
        vibrate.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.tile, hot && styles.tileHot, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
      <LinearGradient colors={['#2E4AA0', '#1A2B63']} style={StyleSheet.absoluteFill} />
      <Text style={styles.tileIcon}>{icon}</Text>
      <Text style={styles.tileTitle} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.tileSub} numberOfLines={1}>
        {sub}
      </Text>
    </Pressable>
  );
}

export function HomeScreen({ onPlay, onLevels, onDaily, onEndless, onLocker, onSettings, onLearn }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const stars = totalStars(save);
  const allDone = doneCount(save) >= LEVELS;
  const next = save.unlocked;
  const done = dailyDone(save);
  const gift = UNLOCKS.find((u) => u.stars > stars);
  const learn = !save.seenIntro;

  const big = learn
    ? { title: 'FIRST RUN  ▶', sub: 'A coach shows you how (1 minute)', go: onLearn }
    : allDone
      ? { title: 'ALL TRACKS DONE!', sub: 'Replay any track', go: onLevels }
      : { title: `LEVEL ${next}  ▶`, sub: `${doneCount(save)} of ${LEVELS} tracks done`, go: () => onPlay(next) };

  // the live demo fills the left side, kept in proportion
  const demoW = Math.min(width * 0.44, 460);
  const demoH = Math.min(demoW * 0.46, height * 0.42);

  return (
    <Screen scene="home">
      <View style={styles.bar}>
        <View style={styles.chips}>
          <View style={styles.chip} accessibilityLabel={`${stars} stars`}>
            <Text style={[styles.chipIcon, { color: C.gold }]}>★</Text>
            <Text style={styles.chipText}>{stars}</Text>
          </View>
          <View style={styles.chip} accessibilityLabel={`Daily streak ${save.daily.streak} days`}>
            <Text style={styles.chipIcon}>🔥</Text>
            <Text style={styles.chipText}>{save.daily.streak}</Text>
          </View>
          {save.endless.best > 0 ? (
            <View style={styles.chip} accessibilityLabel={`Endless record ${save.endless.best} metres`}>
              <Text style={styles.chipIcon}>🏆</Text>
              <Text style={styles.chipText}>{save.endless.best} m</Text>
            </View>
          ) : null}
        </View>
        <IconBtn icon="⚙" label="Settings" onPress={onSettings} />
      </View>
      <View style={{ flex: 1, flexDirection: 'row', gap: 22 }}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: 10 }}>
          <Animated.View entering={FadeInDown.duration(400)} style={{ alignItems: 'center' }} accessibilityRole="header" accessibilityLabel="Leapline">
            <Text style={styles.logo}>
              Leap<Text style={{ color: C.lime }}>line</Text>
            </Text>
            <Text style={styles.tag}>Run. Jump. Slide. Don’t stop.</Text>
          </Animated.View>
          <Suspense fallback={<View style={[styles.demoWait, { width: demoW, height: demoH }]} />}>
            <DemoRun width={demoW} height={demoH} />
          </Suspense>
        </View>
        <ScrollView style={{ flex: 1.05 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 4 }} showsVerticalScrollIndicator={false}>
          <Animated.View entering={FadeInRight.delay(100).duration(400)} style={{ gap: 10 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${big.title.replace('  ▶', '')}: ${big.sub}`}
              onPress={() => {
                play('tap');
                vibrate.tap();
                big.go();
              }}
              style={({ pressed }) => [styles.play, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
              <LinearGradient colors={[C.accentLight, C.accent, C.accentDark]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
              <View style={styles.playShine} />
              <Text style={styles.playText}>{big.title}</Text>
              <Text style={styles.playSub}>{big.sub}</Text>
            </Pressable>
            {gift ? (
              <View style={styles.next} accessible accessibilityLabel={`Next unlock: ${gift.name} ${gift.kind.toLowerCase()}, ${stars} of ${gift.stars} stars`}>
                <Text style={styles.nextText}>
                  🎁 Next {gift.kind.toLowerCase()}: <Text style={{ color: C.lime }}>{gift.name}</Text> · ★ {stars}/{gift.stars}
                </Text>
                <View style={styles.track}>
                  <LinearGradient colors={[C.gold, C.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, width: `${Math.max(4, (stars / gift.stars) * 100)}%` }} />
                </View>
              </View>
            ) : null}
            <View style={styles.tiles}>
              <MenuTile
                icon="📅"
                title="Daily"
                sub={done ? `Done · 🔥 ${save.daily.streak}` : save.daily.streak ? `Keep 🔥 ${save.daily.streak}` : 'New every day'}
                hot={!done}
                onPress={onDaily}
                label={done ? `Daily track done today, streak ${save.daily.streak}` : 'Daily track'}
              />
              <MenuTile icon="♾️" title="Endless" sub={save.endless.best ? `Best ${save.endless.best} m` : 'How far?'} onPress={onEndless} label={`Endless run${save.endless.best ? `, best ${save.endless.best} metres` : ''}`} />
              <MenuTile icon="🗺️" title="Levels" sub={`${doneCount(save)}/${LEVELS}`} onPress={onLevels} label={`All levels: ${doneCount(save)} of ${LEVELS} done`} />
              <MenuTile icon="👟" title="Locker" sub="Outfits & trails" onPress={onLocker} label="Locker room: outfits and trails" />
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="How to play" onPress={onLearn} style={({ pressed }) => [styles.small, { opacity: pressed ? 0.6 : 1 }]}>
              <Text style={styles.smallText}>How to play ›</Text>
            </Pressable>
          </Animated.View>
        </ScrollView>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(14,22,60,0.85)', borderRadius: 14, paddingHorizontal: 12, height: 36, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  chipIcon: { fontSize: 15 },
  logo: { fontFamily: FONT.bold, fontSize: 44, color: '#FFFFFF', letterSpacing: 1, textShadowColor: 'rgba(0,0,0,0.35)', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 0 },
  tag: { fontFamily: FONT.semi, fontSize: 14, color: C.soft },
  demoWait: { borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.08)' },
  play: { minHeight: 74, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, boxShadow: '0 6px 0 #6E1E0C, 0 10px 18px rgba(0,0,0,0.3)' },
  playShine: { position: 'absolute', left: 14, right: 14, top: 5, height: 26, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)' },
  playText: { fontFamily: FONT.bold, fontSize: 24, color: '#FFFFFF', letterSpacing: 1.5, textShadowColor: 'rgba(0,0,0,0.25)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  playSub: { fontFamily: FONT.body, fontSize: 14, color: '#FFE3D8' },
  small: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 10 },
  smallText: { fontFamily: FONT.semi, fontSize: 14, color: C.lime },
  next: { backgroundColor: 'rgba(14,22,60,0.8)', borderRadius: 16, padding: 9, gap: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  nextText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, height: 80, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', boxShadow: '0 4px 0 rgba(0,0,0,0.35)' },
  tileHot: { borderColor: C.gold, borderWidth: 2.5 },
  tileIcon: { fontSize: 22 },
  tileTitle: { fontFamily: FONT.bold, fontSize: 15, color: C.ink, marginTop: 2 },
  tileSub: { fontFamily: FONT.body, fontSize: 11.5, color: C.soft, paddingHorizontal: 4 },
});

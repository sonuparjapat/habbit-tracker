import { lazy, Suspense } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { IconBtn, Screen } from '../components/ui';
import { LEVELS } from '../engine/run';
import { missionPay, missionsOf } from '../missions';
import { loadSkia } from '../skia';
import { play, vibrate } from '../sound';
import { dailyDone, doneCount, totalStars, turnScreen, useSave } from '../store';
import { C, FONT, HEROES } from '../theme';

const DemoRun = lazy(() =>
  loadSkia()
    .then(() => import('../components/DemoRun'))
    .then((m) => ({ default: m.DemoRun })),
);

type Props = { onPlay: (num: number) => void; onLevels: () => void; onDaily: () => void; onEndless: () => void; onHeroes: () => void; onSettings: () => void; onLearn: () => void };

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
      <LinearGradient colors={['#23706A', '#0E3C3E']} style={StyleSheet.absoluteFill} />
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

export function HomeScreen({ onPlay, onLevels, onDaily, onEndless, onHeroes, onSettings, onLearn }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const stars = totalStars(save);
  const next = save.unlocked;
  const done = dailyDone(save);
  const nextHero = HEROES.findIndex((_, i) => !save.heroes.includes(i));
  const canBuy = nextHero > 0 && save.coins >= HEROES[nextHero].cost;
  const big = !save.seenIntro
    ? { title: 'FIRST RUN  ▶', sub: 'Learn the moves in one minute', go: onLearn }
    : doneCount(save) >= LEVELS
      ? { title: 'ALL LEVELS DONE!', sub: 'Replay any level', go: onLevels }
      : { title: `LEVEL ${next}  ▶`, sub: `${doneCount(save)} of ${LEVELS} levels done`, go: () => onPlay(next) };
  const demoW = wide ? Math.min(width * 0.42, 430) : Math.min(width - 32, 460);
  const demoH = wide ? Math.min(demoW * 0.5, height * 0.42) : Math.min(230, height * 0.27);
  const goals = missionsOf(save.missions.set);

  const left = (
    <View style={{ alignItems: 'center', justifyContent: 'center', gap: 8, ...(wide ? { flex: 1 } : {}) }}>
      <Animated.View entering={FadeInDown.duration(400)} style={{ alignItems: 'center' }} accessibilityRole="header" accessibilityLabel="Ruin Runner">
        <Text style={styles.logo}>
          Ruin <Text style={{ color: C.gold }}>Runner</Text>
        </Text>
        <Text style={styles.tag}>Run. Jump. Slide. Outrun the giant.</Text>
      </Animated.View>
      <Suspense fallback={<View style={[styles.demoWait, { width: demoW, height: demoH }]} />}>
        <DemoRun width={demoW} height={demoH} level={Math.max(14, Math.min(LEVELS, next))} />
      </Suspense>
    </View>
  );
  const right = (
    <Animated.View entering={FadeInDown.delay(100).duration(400)} style={{ gap: 10 }}>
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
      <View style={styles.tiles}>
        <MenuTile icon="📅" title="Daily" sub={done ? 'Done today' : save.daily.streak ? `Keep 🔥 ${save.daily.streak}` : 'New every day'} hot={!done && save.seenIntro} onPress={onDaily} label={done ? 'Daily path, done today' : 'Daily path'} />
        <MenuTile icon="♾️" title="Endless" sub={save.endless.best ? `Best ${save.endless.best} m` : 'How far?'} onPress={onEndless} label="Endless run" />
        <MenuTile icon="🗺️" title="Levels" sub={`${doneCount(save)}/${LEVELS}`} onPress={onLevels} label={`All levels: ${doneCount(save)} of ${LEVELS} done`} />
        <MenuTile icon="🦸" title="Heroes" sub={canBuy ? 'New hero ready!' : `${save.heroes.length}/${HEROES.length}`} hot={canBuy} onPress={onHeroes} label={`Heroes: ${save.heroes.length} of ${HEROES.length}`} />
      </View>
      <View style={styles.missions}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={styles.missionHead}>🎯 MISSIONS</Text>
          <Text style={[styles.missionHead, { color: C.gold }]}>+{missionPay(save.missions.set)} coins</Text>
        </View>
        {goals.map((m, i) => {
          const have = Math.min(m.goal, save.missions.prog[i] ?? 0);
          const ok = have >= m.goal;
          return (
            <View key={m.key} style={{ gap: 3 }} accessible accessibilityLabel={`${m.text}: ${have} of ${m.goal}`}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <Text style={[styles.missionText, { flex: 1 }, ok && { color: C.good }]}>
                  {ok ? '✓' : m.icon}  {m.text}
                </Text>
                <Text style={styles.missionText}>
                  {have}/{m.goal}
                </Text>
              </View>
              <View style={styles.track}>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: ok ? C.good : C.accent, width: `${(have / m.goal) * 100}%` }} />
              </View>
            </View>
          );
        })}
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="How to play" onPress={onLearn} style={({ pressed }) => [styles.small, { opacity: pressed ? 0.6 : 1 }]}>
        <Text style={styles.smallText}>How to play ›</Text>
      </Pressable>
    </Animated.View>
  );

  return (
    <Screen scene="home">
      <View style={styles.bar}>
        <View style={styles.chips}>
          <Chip icon="★" color={C.gold} text={String(stars)} label={`${stars} stars`} />
          <Chip icon="●" color={C.accentLight} text={String(save.coins)} label={`${save.coins} coins`} />
          {save.daily.streak ? <Chip icon="🔥" text={String(save.daily.streak)} label={`Daily streak ${save.daily.streak} days`} /> : null}
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <IconBtn icon="⟳" label={wide ? 'Turn the screen upright' : 'Turn the screen sideways'} onPress={turnScreen} />
          <IconBtn icon="⚙" label="Settings" onPress={onSettings} />
        </View>
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 20 }}>
          {left}
          <ScrollView style={{ flex: 1.05 }} contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingVertical: 4 }} showsVerticalScrollIndicator={false}>
            {right}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', gap: 14, paddingVertical: 8 }} showsVerticalScrollIndicator={false}>
          {left}
          {right}
        </ScrollView>
      )}
    </Screen>
  );
}
function Chip({ icon, text, label, color }: { icon: string; text: string; label: string; color?: string }) {
  return (
    <View style={styles.chip} accessible accessibilityLabel={label}>
      <Text style={[styles.chipIcon, color ? { color } : null]}>{icon}</Text>
      <Text style={styles.chipText}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chips: { flexDirection: 'row', gap: 6, flexShrink: 1 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(6,30,32,0.85)', borderRadius: 14, paddingHorizontal: 10, height: 36, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  chipIcon: { fontSize: 15 },
  logo: { fontFamily: FONT.bold, fontSize: 42, color: '#FFFFFF', letterSpacing: 0.5, textShadowColor: 'rgba(0,0,0,0.4)', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 0 },
  tag: { fontFamily: FONT.semi, fontSize: 14, color: C.soft },
  demoWait: { borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.08)' },
  play: { minHeight: 74, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, boxShadow: '0 6px 0 #6A3004, 0 10px 18px rgba(0,0,0,0.3)' },
  playShine: { position: 'absolute', left: 14, right: 14, top: 5, height: 26, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)' },
  playText: { fontFamily: FONT.bold, fontSize: 26, color: '#FFFFFF', letterSpacing: 1.5, textShadowColor: 'rgba(80,30,0,0.6)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 3 },
  playSub: { fontFamily: FONT.semi, fontSize: 14, color: '#FFFFFF', textShadowColor: 'rgba(80,30,0,0.7)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  small: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 10 },
  smallText: { fontFamily: FONT.semi, fontSize: 14, color: C.lime },
  missions: { backgroundColor: 'rgba(6,30,32,0.8)', borderRadius: 18, padding: 12, gap: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  missionHead: { fontFamily: FONT.bold, fontSize: 13, color: C.lime, letterSpacing: 1 },
  missionText: { fontFamily: FONT.semi, fontSize: 13.5, color: C.ink },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, height: 82, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', boxShadow: '0 4px 0 rgba(0,0,0,0.35)' },
  tileHot: { borderColor: C.gold, borderWidth: 2.5 },
  tileIcon: { fontSize: 22 },
  tileTitle: { fontFamily: FONT.bold, fontSize: 14, color: C.ink, marginTop: 2 },
  tileSub: { fontFamily: FONT.body, fontSize: 11, color: C.soft, paddingHorizontal: 2 },
});

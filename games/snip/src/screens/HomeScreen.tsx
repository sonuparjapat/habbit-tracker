import { lazy, Suspense } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { IconBtn, Screen } from '../components/ui';
import { LEVELS } from '../engine/levels';
import { loadSkia } from '../skia';
import { play, vibrate } from '../sound';
import { dailyDone, doneCount, totalStars, turnScreen, useSave } from '../store';
import { ANIMALS, C, FONT, PAPERS } from '../theme';

const DemoPaper = lazy(() =>
  loadSkia()
    .then(() => import('../components/DemoPaper'))
    .then((m) => ({ default: m.DemoPaper })),
);

type Props = { onPlay: (num: number) => void; onLevels: () => void; onDaily: () => void; onRush: () => void; onStudio: () => void; onPapers: () => void; onSettings: () => void; onLearn: () => void };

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
      <LinearGradient colors={['#65459A', '#38235C']} style={StyleSheet.absoluteFill} />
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

export function HomeScreen({ onPlay, onLevels, onDaily, onRush, onStudio, onPapers, onSettings, onLearn }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const stars = totalStars(save);
  const next = save.unlocked;
  const done = dailyDone(save);
  const nextPaper = PAPERS.find((x) => x.stars > stars);
  const nextBoss = Math.min(LEVELS, Math.ceil(next / 10) * 10);
  const goals = [
    ...(nextPaper ? [{ key: 'paper', icon: '🎁', text: `New paper: ${nextPaper.name}`, have: stars, goal: nextPaper.stars, unit: '★' }] : []),
    { key: 'boss', icon: '🐉', text: `Boss: the ${ANIMALS[(nextBoss / 10 - 1) % 6].toLowerCase()}`, have: next, goal: nextBoss, unit: 'level' },
  ];
  const big = !save.seenIntro
    ? { title: 'FIRST PAPER  ▶', sub: 'Learn it in one minute', go: onLearn }
    : doneCount(save) >= LEVELS
      ? { title: 'ALL LEVELS DONE!', sub: 'Replay any level', go: onLevels }
      : { title: `LEVEL ${next}  ▶`, sub: `${doneCount(save)} of ${LEVELS} levels done`, go: () => onPlay(next) };
  const demo = Math.floor(wide ? Math.min(width * 0.36, height * 0.5) : Math.min(width - 60, height * 0.24, 250));

  const left = (
    <View style={{ alignItems: 'center', justifyContent: 'center', gap: 8, ...(wide ? { flex: 1 } : {}) }}>
      <Animated.View entering={FadeInDown.duration(400)} style={{ alignItems: 'center' }} accessibilityRole="header" accessibilityLabel="Snip">
        <Text style={styles.logo}>
          Sn<Text style={{ color: C.gold }}>i</Text>p
        </Text>
        <Text style={styles.tag}>Fold it. Punch it. Can you see it?</Text>
      </Animated.View>
      <Suspense fallback={<View style={[styles.demoWait, { width: demo, height: demo }]} />}>
        <DemoPaper size={demo} paper={save.paper} level={Math.max(16, next)} />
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
        <MenuTile icon="📅" title="Daily" sub={done ? 'Done today' : save.daily.streak ? `Keep 🔥 ${save.daily.streak}` : 'New every day'} hot={!done && save.seenIntro} onPress={onDaily} label={done ? 'Daily papers, done today' : 'Daily papers'} />
        <MenuTile icon="⏱️" title="Rush" sub={save.rush.best ? `Best ${save.rush.best}` : '60 seconds'} onPress={onRush} label="Paper rush: 60 seconds" />
        <MenuTile icon="🗺️" title="Levels" sub={`${doneCount(save)}/${LEVELS}`} onPress={onLevels} label={`All levels: ${doneCount(save)} of ${LEVELS} done`} />
      </View>
      <View style={styles.tiles}>
        <MenuTile icon="✂️" title="Studio" sub="Fold what you like" onPress={onStudio} label="Studio: fold and punch what you like" />
        <MenuTile icon="🎨" title="Collection" sub={`${PAPERS.filter((x) => x.stars <= stars).length}/${PAPERS.length} papers`} onPress={onPapers} label="Collection: papers and origami beasts" />
      </View>
      <View style={styles.missions}>
        <Text style={styles.missionHead}>🎯 COMING UP</Text>
        {goals.map((m) => (
          <View key={m.key} style={{ gap: 3 }} accessible accessibilityLabel={`${m.text}: ${m.have} of ${m.goal}`}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={[styles.missionText, { flex: 1 }]} numberOfLines={1}>
                {m.icon}  {m.text}
              </Text>
              <Text style={styles.missionText}>
                {m.unit} {m.have}/{m.goal}
              </Text>
            </View>
            <View style={styles.track}>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: C.accent, width: `${(m.have / m.goal) * 100}%` }} />
            </View>
          </View>
        ))}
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
  chip: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(36,22,63,0.85)', borderRadius: 14, paddingHorizontal: 10, height: 36, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  chipIcon: { fontSize: 15 },
  logo: { fontFamily: FONT.bold, fontSize: 52, color: '#FFFFFF', letterSpacing: 0.5, textShadowColor: 'rgba(0,0,0,0.4)', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 0 },
  tag: { fontFamily: FONT.semi, fontSize: 14, color: C.soft },
  demoWait: { borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.08)' },
  play: { minHeight: 74, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, boxShadow: '0 6px 0 #6E1230, 0 10px 18px rgba(0,0,0,0.3)' },
  playShine: { position: 'absolute', left: 14, right: 14, top: 5, height: 26, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)' },
  playText: { fontFamily: FONT.bold, fontSize: 26, color: '#FFFFFF', letterSpacing: 1.5, textShadowColor: 'rgba(90,10,40,0.6)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 3 },
  playSub: { fontFamily: FONT.semi, fontSize: 14, color: '#FFFFFF', textShadowColor: 'rgba(90,10,40,0.7)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2 },
  small: { alignSelf: 'center', paddingVertical: 4, paddingHorizontal: 10 },
  smallText: { fontFamily: FONT.semi, fontSize: 14, color: C.lime },
  missions: { backgroundColor: 'rgba(36,22,63,0.8)', borderRadius: 18, padding: 12, gap: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  missionHead: { fontFamily: FONT.bold, fontSize: 13, color: C.lime, letterSpacing: 1 },
  missionText: { fontFamily: FONT.semi, fontSize: 13.5, color: C.ink },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.14)', overflow: 'hidden' },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, height: 76, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', boxShadow: '0 4px 0 rgba(0,0,0,0.35)' },
  tileHot: { borderColor: C.gold, borderWidth: 2.5 },
  tileIcon: { fontSize: 22 },
  tileTitle: { fontFamily: FONT.bold, fontSize: 14, color: C.ink, marginTop: 2 },
  tileSub: { fontFamily: FONT.body, fontSize: 11, color: C.soft, paddingHorizontal: 2 },
});

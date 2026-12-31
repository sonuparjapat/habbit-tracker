import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';
import { Tile } from '../components/Tile';
import { IconBtn, Screen, TurnBtn, useWide } from '../components/ui';
import { FLOORS_PER_RUN, RELIC_KEYS, targetAt, VALUE } from '../engine/lexicon';
import { describe } from '../missions';
import { play, vibrate } from '../sound';
import { dailyDoneToday, startRun, useSave, type Save } from '../store';
import { C, FONT, LIBRARIES, TILE_SETS } from '../theme';

type Props = { onRun: () => void; onRelics: () => void; onSettings: () => void; onTraining: () => void; onLibrary: () => void };

const TITLE = 'lexicon'.split('');

/** The next thing the library will open: a tile set (by words played) or a room (by best floor). */
export function nextUnlock(save: Save): { name: string; have: number; need: number; unit: string } | null {
  const set = TILE_SETS.find((t) => t.words > save.words);
  const lib = LIBRARIES.find((l) => l.floor > save.bestFloor);
  const a = set ? { name: `${set.name} tiles`, have: save.words, need: set.words, unit: 'words' } : null;
  const b = lib ? { name: `${lib.name}`, have: save.bestFloor, need: lib.floor, unit: 'floor' } : null;
  if (!a) return b;
  if (!b) return a;
  return a.have / a.need >= b.have / b.need ? a : b; // whichever is closer
}

/** A title tile that gently bobs, each one a moment after the last, like a wave. */
function BobTile({ i, children }: { i: number; children: ReactNode }) {
  const still = useReducedMotion();
  const y = useSharedValue(0);
  useEffect(() => {
    if (!still) y.set(withDelay(i * 140, withRepeat(withTiming(-6, { duration: 900, easing: Easing.inOut(Easing.sin) }), -1, true)));
  }, [y, i, still]);
  const style = useAnimatedStyle(() => ({ transform: [{ translateY: y.get() }, { rotate: `${(i % 2 ? 1 : -1) * 4}deg` }] }));
  return <Animated.View style={style}>{children}</Animated.View>;
}

/** A compact menu tile with an icon, a name and a line under it. */
function MenuTile({ icon, title, sub, onPress, hot, disabled, label }: { icon: string; title: string; sub: string; onPress: () => void; hot?: boolean; disabled?: boolean; label?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? `${title}: ${sub}`}
      disabled={disabled}
      onPress={() => {
        play('tap');
        vibrate.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.tile, hot && styles.tileHot, { opacity: disabled ? 0.6 : 1, transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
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

export function HomeScreen({ onRun, onRelics, onSettings, onTraining, onLibrary }: Props) {
  const save = useSave();
  const wide = useWide();
  const run = save.run;
  const dailyDone = dailyDoneToday(save);
  const next = nextUnlock(save);

  /** Start a run; if one is in progress, ask first (it ends and its records are kept). */
  const begin = (daily: boolean) => {
    const go = () => {
      startRun(daily);
      onRun();
    };
    if (!run) return go();
    Alert.alert('Start a new run?', `Your run on floor ${run.floor}${run.daily ? ' (today’s daily)' : ''} will end. Its records and missions still count.`, [
      { text: 'Keep playing', style: 'cancel' },
      { text: 'New run', style: 'destructive', onPress: go },
    ]);
  };

  // the big button: learn first, then carry on a run, otherwise start one
  const learn = !save.seenIntro && !run;
  const big = learn
    ? { title: 'LEARN TO PLAY  ▶', sub: 'A coach shows you, step by step (1 minute)', go: onTraining }
    : run
      ? { title: run.phase === 'shop' ? 'CONTINUE (SHOP)  ▶' : 'CONTINUE  ▶', sub: `${run.daily ? 'Daily · ' : ''}Floor ${run.floor} · ${run.phase === 'shop' ? 'cleared' : `${run.score} of ${targetAt(run, run.floor)} points`}`, go: onRun }
      : { title: 'NEW RUN  ▶', sub: save.runs === 0 ? `Climb ${FLOORS_PER_RUN} floors of word puzzles` : `${save.wins} ${save.wins === 1 ? 'win' : 'wins'} in ${save.runs} ${save.runs === 1 ? 'run' : 'runs'}`, go: () => begin(false) };

  const hero = (
    <View style={styles.hero}>
      <View style={styles.titleRow} accessibilityRole="header" accessibilityLabel="Lexicon Run">
        {TITLE.map((ch, i) => (
          <Animated.View key={i} entering={FadeInDown.delay(i * 60).duration(300)}>
            <BobTile i={i}>
              <Tile ch={ch} value={VALUE[ch]} size={wide ? 40 : 42} />
            </BobTile>
          </Animated.View>
        ))}
      </View>
      <Text style={styles.run}>RUN</Text>
      <Text style={styles.tag}>Spell words, collect relics, climb {FLOORS_PER_RUN} floors</Text>
      <View style={styles.records}>
        <Rec label="Best floor" value={`${save.bestFloor}/${FLOORS_PER_RUN}`} />
        <Rec label="Best word" value={save.bestWord.word ? `${save.bestWord.points}` : '-'} sub={save.bestWord.word.toUpperCase()} />
        <Rec label="Words played" value={String(save.words)} />
      </View>
    </View>
  );

  const actions = (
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
        <LinearGradient colors={['#9A73F0', C.accent, '#4E2A9E']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
        <View style={styles.playShine} />
        <Text style={styles.playText}>{big.title}</Text>
        <Text style={styles.playSub}>{big.sub}</Text>
      </Pressable>
      {run || learn ? (
        <Pressable accessibilityRole="button" accessibilityLabel="New run" onPress={() => begin(false)} style={({ pressed }) => [styles.small, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={styles.smallText}>{learn ? 'Skip and start a run ›' : 'Start a new run instead ›'}</Text>
        </Pressable>
      ) : null}
      {next ? (
        <View style={styles.next} accessible accessibilityLabel={`Next in your library: ${next.name}, ${next.unit === 'floor' ? `reach floor ${next.need}` : `play ${next.need} words`}`}>
          <Text style={styles.nextText}>
            🎁 Next: <Text style={{ color: C.accent }}>{next.name}</Text> · {next.unit === 'floor' ? `reach floor ${next.need}` : `${next.have}/${next.need} words`}
          </Text>
          <View style={styles.track}>
            <LinearGradient colors={[C.gold, C.accent]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, width: `${Math.max(4, (next.have / next.need) * 100)}%` }} />
          </View>
        </View>
      ) : null}
      <View style={styles.tiles}>
        <MenuTile
          icon="📅"
          title="Daily run"
          sub={dailyDone ? `Done · 🔥 ${save.daily.streak}` : run?.daily ? 'In progress' : save.daily.streak ? `Keep the 🔥 ${save.daily.streak}` : 'Same for all'}
          hot={!dailyDone}
          disabled={dailyDone}
          onPress={() => (run?.daily ? onRun() : begin(true))}
          label={dailyDone ? `Daily run done today, floor ${save.daily.todayFloor}` : 'Daily run'}
        />
        <MenuTile icon="🏺" title="Relics" sub={`${save.unlocked.length}/${RELIC_KEYS.length} · perks`} onPress={onRelics} label="Relics and perks" />
        <MenuTile icon="📚" title="Library" sub="Tiles & rooms" onPress={onLibrary} label="Library: tile sets and rooms" />
      </View>

      <View style={styles.missions}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Text style={styles.mTitle}>🎯 Missions</Text>
          <Text style={styles.mHave}>{save.stars} ★ to spend</Text>
        </View>
        {save.missions.map((m) => (
          <View key={m.id} style={styles.mRow}>
            <View style={styles.mDot} />
            <Text style={styles.mText}>{describe(m)}</Text>
            <View style={styles.mPrize}>
              <Text style={styles.mStars}>+{m.stars} ★</Text>
            </View>
          </View>
        ))}
        <Text style={styles.mFoot}>Missions finish at the end of a run. Spend stars on perks.</Text>
      </View>
      {save.seenIntro ? (
        <Pressable accessibilityRole="button" accessibilityLabel="How to play: replay the coached training floor" onPress={onTraining} style={({ pressed }) => [styles.small, { opacity: pressed ? 0.6 : 1 }]}>
          <Text style={styles.smallText}>How to play ›</Text>
        </Pressable>
      ) : null}
    </Animated.View>
  );

  return (
    <Screen scene="home">
      <View style={styles.bar}>
        <View style={styles.chips}>
          <View style={styles.chip} accessibilityLabel={`${save.stars} stars`}>
            <Text style={[styles.chipIcon, { color: C.gold }]}>★</Text>
            <Text style={styles.chipText}>{save.stars}</Text>
          </View>
          <View style={styles.chip} accessibilityLabel={`Daily streak ${save.daily.streak} days`}>
            <Text style={styles.chipIcon}>🔥</Text>
            <Text style={styles.chipText}>{save.daily.streak}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <TurnBtn />
          <IconBtn icon="⚙" label="Settings" onPress={onSettings} />
        </View>
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 20 }}>
          <View style={{ flex: 1, justifyContent: 'center' }}>{hero}</View>
          <ScrollView style={{ flex: 1.1 }} contentContainerStyle={{ paddingVertical: 6 }}>
            {actions}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: 70 }} showsVerticalScrollIndicator={false}>
          {/* the empty band at the top is where the floating letters drift */}
          <View style={{ height: 108 }} />
          {hero}
          {actions}
        </ScrollView>
      )}
    </Screen>
  );
}

function Rec({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={styles.rec}>
      <Text style={styles.recValue} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {sub ? (
        <Text style={styles.recSub} numberOfLines={1} adjustsFontSizeToFit>
          {sub}
        </Text>
      ) : null}
      <Text style={styles.recLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', borderRadius: 14, paddingHorizontal: 12, height: 36, boxShadow: '0 2px 0 rgba(60,40,90,0.15)' },
  chipText: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  chipIcon: { fontSize: 15 },
  hero: { alignItems: 'center', marginBottom: 16 },
  titleRow: { flexDirection: 'row', gap: 4, justifyContent: 'center' },
  run: { fontFamily: FONT.bold, fontSize: 34, color: C.accent, letterSpacing: 10, marginTop: 6, textShadowColor: 'rgba(108,63,209,0.25)', textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 },
  tag: { fontFamily: FONT.semi, fontSize: 14, color: C.soft, textAlign: 'center', marginTop: 2 },
  records: { flexDirection: 'row', gap: 8, marginTop: 14, alignSelf: 'stretch' },
  rec: { flex: 1, backgroundColor: '#FFFFFF', borderRadius: 16, paddingVertical: 8, alignItems: 'center', boxShadow: '0 3px 0 rgba(60,40,90,0.12)' },
  recValue: { fontFamily: FONT.bold, fontSize: 20, color: C.ink },
  recSub: { fontFamily: FONT.semi, fontSize: 11, color: C.accent },
  recLabel: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  play: { minHeight: 76, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', paddingVertical: 10, boxShadow: '0 6px 0 #3A1F78, 0 10px 18px rgba(60,30,120,0.3)' },
  playShine: { position: 'absolute', left: 14, right: 14, top: 5, height: 26, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.2)' },
  playText: { fontFamily: FONT.bold, fontSize: 24, color: '#FFFFFF', letterSpacing: 1.5, textShadowColor: 'rgba(0,0,0,0.2)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  playSub: { fontFamily: FONT.body, fontSize: 13, color: '#E7DCFF' },
  small: { alignSelf: 'center', paddingVertical: 5, paddingHorizontal: 14, borderRadius: 999, backgroundColor: 'rgba(255,255,255,0.92)' },
  smallText: { fontFamily: FONT.semi, fontSize: 14, color: C.accent },
  next: { backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 16, padding: 10, gap: 6 },
  nextText: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, textAlign: 'center' },
  track: { height: 8, borderRadius: 4, backgroundColor: '#ECE4F7', overflow: 'hidden' },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, height: 84, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: 'rgba(60,40,90,0.1)', boxShadow: '0 4px 0 rgba(60,40,90,0.15)' },
  tileHot: { borderColor: C.gold, borderWidth: 2.5 },
  tileIcon: { fontSize: 22 },
  tileTitle: { fontFamily: FONT.bold, fontSize: 15, color: C.ink, marginTop: 2 },
  tileSub: { fontFamily: FONT.body, fontSize: 12, color: C.soft, paddingHorizontal: 4 },
  missions: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 14, boxShadow: '0 4px 0 rgba(60,40,90,0.12)' },
  mTitle: { fontFamily: FONT.bold, fontSize: 18, color: C.ink, marginBottom: 4 },
  mHave: { fontFamily: FONT.semi, fontSize: 13, color: '#B07415' },
  mRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 7, gap: 10, borderTopWidth: 1, borderTopColor: '#EEE6F7' },
  mDot: { width: 10, height: 10, borderRadius: 5, borderWidth: 2, borderColor: C.accent },
  mText: { flex: 1, fontFamily: FONT.body, fontSize: 15, color: C.ink },
  mPrize: { backgroundColor: '#FFF2D6', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 2 },
  mStars: { fontFamily: FONT.bold, fontSize: 14, color: '#B07415' },
  mFoot: { fontFamily: FONT.body, fontSize: 12, color: C.soft, marginTop: 4 },
});

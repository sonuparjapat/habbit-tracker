import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Tile } from '../components/Tile';
import { Btn, IconBtn, Screen, T, TurnBtn, useWide } from '../components/ui';
import { FLOORS_PER_RUN, RELIC_KEYS, targetFor, VALUE } from '../engine/lexicon';
import { describe } from '../missions';
import { dailyDoneToday, startRun, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onRun: () => void; onRelics: () => void; onSettings: () => void; onTraining: () => void };

const TITLE = 'lexicon'.split('');

export function HomeScreen({ onRun, onRelics, onSettings, onTraining }: Props) {
  const save = useSave();
  const wide = useWide();
  const run = save.run;
  const dailyDone = dailyDoneToday(save);

  /** Start a run; if one is in progress, ask first (it ends and its records are kept). */
  const begin = (daily: boolean) => {
    const go = () => {
      startRun(daily);
      onRun();
    };
    if (!run) return go();
    Alert.alert(
      'Start a new run?',
      `Your run on floor ${run.floor}${run.daily ? ' (today’s daily)' : ''} will end. Its records and missions still count.`,
      [
        { text: 'Keep playing', style: 'cancel' },
        { text: 'New run', style: 'destructive', onPress: go },
      ],
    );
  };

  const hero = (
    <View style={styles.hero}>
      <View style={styles.titleRow} accessibilityRole="header" accessibilityLabel="Lexicon Run">
        {TITLE.map((ch, i) => (
          <Animated.View key={i} entering={FadeInDown.delay(i * 60).duration(300)} style={{ transform: [{ rotate: `${(i % 2 ? 1 : -1) * 4}deg` }] }}>
            <Tile ch={ch} value={VALUE[ch]} size={wide ? 40 : 42} />
          </Animated.View>
        ))}
      </View>
      <Text style={styles.run}>RUN</Text>
      <Text style={[T.body, { textAlign: 'center', marginTop: 4 }]}>Spell words, collect relics, climb {FLOORS_PER_RUN} floors</Text>
      <View style={styles.records}>
        <Rec label="Best floor" value={String(save.bestFloor)} />
        <Rec label="Best word" value={save.bestWord.word ? `${save.bestWord.points}` : '-'} sub={save.bestWord.word.toUpperCase()} />
        <Rec label="Stars" value={`${save.stars} ★`} />
      </View>
    </View>
  );

  const actions = (
    <View style={{ gap: 12 }}>
      {/* a new player learns by doing first: a coached training floor */}
      {!save.seenIntro && !run ? <Btn title="Learn to play" sub="A coach shows you, step by step (1 minute)" onPress={onTraining} /> : null}
      {run ? (
        <Btn
          title={run.phase === 'shop' ? 'Continue (shop)' : 'Continue'}
          sub={`${run.daily ? 'Daily · ' : ''}Floor ${run.floor} · ${run.phase === 'shop' ? 'cleared' : `${run.score} of ${targetFor(run.floor)} points`}`}
          onPress={onRun}
        />
      ) : null}
      <Btn title="New run" kind={run || !save.seenIntro ? 'light' : 'primary'} sub={save.runs === 0 ? 'Start here' : `${save.wins} wins in ${save.runs} runs`} onPress={() => begin(false)} />
      <Btn
        title={dailyDone ? `Daily done · floor ${save.daily.todayFloor}` : run?.daily ? 'Daily run in progress' : 'Daily run'}
        sub={dailyDone ? `Streak ${save.daily.streak} · come back tomorrow` : `Same tiles for everyone today${save.daily.streak ? ` · streak ${save.daily.streak}` : ''}`}
        kind="light"
        disabled={dailyDone}
        onPress={() => (run?.daily ? onRun() : begin(true))}
      />
      <Btn title="Relics & perks" sub={`${save.unlocked.length}/${RELIC_KEYS.length} relics unlocked`} kind="light" onPress={onRelics} />
      {save.seenIntro ? <Btn title="How to play" sub="Replay the coached training floor" kind="light" onPress={onTraining} /> : null}

      <View style={styles.missions}>
        <Text style={styles.mTitle}>Missions</Text>
        {save.missions.map((m) => (
          <View key={m.id} style={styles.mRow}>
            <Text style={styles.mText}>{describe(m)}</Text>
            <Text style={styles.mStars}>+{m.stars} ★</Text>
          </View>
        ))}
        <Text style={[T.body, { fontSize: 12, marginTop: 4 }]}>Missions finish at the end of a run. Spend stars on perks.</Text>
      </View>
    </View>
  );

  return (
    <Screen scene="home">
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
        <TurnBtn />
        <IconBtn icon="⚙" label="Settings" onPress={onSettings} />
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
          <View style={{ height: 70 }} />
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
  hero: { alignItems: 'center', marginBottom: 18 },
  titleRow: { flexDirection: 'row', gap: 4, justifyContent: 'center' },
  run: { fontFamily: FONT.bold, fontSize: 34, color: C.accent, letterSpacing: 10, marginTop: 4 },
  records: { flexDirection: 'row', gap: 8, marginTop: 14, alignSelf: 'stretch' },
  rec: { flex: 1, backgroundColor: 'rgba(255,255,255,0.75)', borderRadius: 16, paddingVertical: 8, alignItems: 'center' },
  recValue: { fontFamily: FONT.bold, fontSize: 20, color: C.ink },
  recSub: { fontFamily: FONT.semi, fontSize: 11, color: C.accent },
  recLabel: { fontFamily: FONT.body, fontSize: 12, color: C.soft },
  missions: { backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: 20, padding: 14 },
  mTitle: { fontFamily: FONT.bold, fontSize: 18, color: C.ink, marginBottom: 4 },
  mRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 6, gap: 10, borderTopWidth: 1, borderTopColor: '#EEE6F7' },
  mText: { flex: 1, fontFamily: FONT.body, fontSize: 15, color: C.ink },
  mStars: { fontFamily: FONT.bold, fontSize: 15, color: '#B07415' },
});

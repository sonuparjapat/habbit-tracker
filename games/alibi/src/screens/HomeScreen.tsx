import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Btn, IconBtn, Screen, Split, T, TurnBtn } from '../components/ui';
import { CASES, settingOf } from '../engine/alibi';
import { dailyDone, rankOf, solvedCount, totalStars, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onPlay: (num: number) => void; onCases: () => void; onDaily: () => void; onSettings: () => void; onTraining: () => void };

export function HomeScreen({ onPlay, onCases, onDaily, onSettings, onTraining }: Props) {
  const save = useSave();
  const stars = totalStars(save);
  const { rank, next } = rankOf(stars);
  const done = dailyDone(save);
  const allDone = solvedCount(save) >= CASES;
  const nextCase = save.unlocked;
  const inProgress = save.progress.some((x) => x.id === String(nextCase));
  const place = settingOf(nextCase);
  const toNext = next ? Math.min(1, stars / next.stars) : 1;

  return (
    <Screen scene="home">
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
        <TurnBtn />
        <IconBtn icon="⚙" label="Settings" onPress={onSettings} />
      </View>
      <Split
        hero={
          <View style={styles.hero}>
            <Animated.Text entering={FadeInDown.duration(400)} style={styles.lens} accessibilityElementsHidden importantForAccessibility="no">
              🔍
            </Animated.Text>
            <Animated.Text entering={FadeInDown.delay(80).duration(400)} style={T.title} accessibilityRole="header">
              Alibi
            </Animated.Text>
            <Text style={[T.body, { textAlign: 'center', marginTop: 4 }]}>Who took it, where, and with what?</Text>
            <View style={styles.rank} accessibilityLabel={`Rank ${rank.name}, ${stars} stars`}>
              <Text style={styles.rankName}>🎖️ {rank.name}</Text>
              <View style={styles.bar}>
                <View style={[styles.fill, { width: `${toNext * 100}%` }]} />
              </View>
              <Text style={styles.rankSub}>{next ? `★ ${stars} / ${next.stars} to ${next.name}` : `★ ${stars} · the top rank!`}</Text>
            </View>
          </View>
        }
        actions={
          <View style={{ gap: 12 }}>
            {/* a new player learns by doing first: the training case, with a coach */}
            {!save.seenIntro ? <Btn title="Learn to play" sub="A coach shows you, step by step (1 minute)" onPress={onTraining} /> : null}
            <Btn
              title={allDone ? 'All 600 cases solved!' : inProgress ? `Continue case ${nextCase}` : `Case ${nextCase}`}
              sub={allDone ? 'Replay any case from the case files' : `${place.icon} ${place.title}`}
              kind={save.seenIntro ? 'primary' : 'light'}
              onPress={() => (allDone ? onCases() : onPlay(nextCase))}
            />
            <Btn
              title="Daily case"
              sub={done ? `Solved today ${'★'.repeat(save.daily.stars)} · streak ${save.daily.streak}` : save.daily.streak ? `Keep your ${save.daily.streak}-day streak going` : 'A new mystery every day'}
              kind="light"
              onPress={onDaily}
            />
            <Btn title="Case files" sub={`${solvedCount(save)} of ${CASES} solved`} kind="light" onPress={onCases} />
            {save.seenIntro ? <Btn title="How to play" sub="Replay the training case" kind="light" onPress={onTraining} /> : null}
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  lens: { fontSize: 56 },
  rank: { marginTop: 16, alignSelf: 'stretch', maxWidth: 360, width: '100%', backgroundColor: 'rgba(255,255,255,0.8)', borderRadius: 18, padding: 12, alignItems: 'center' },
  rankName: { fontFamily: FONT.bold, fontSize: 18, color: C.ink },
  bar: { alignSelf: 'stretch', height: 10, borderRadius: 5, backgroundColor: 'rgba(181,54,58,0.15)', marginTop: 8, overflow: 'hidden' },
  fill: { height: 10, borderRadius: 5, backgroundColor: C.accent },
  rankSub: { fontFamily: FONT.semi, fontSize: 13, color: C.soft, marginTop: 6 },
});

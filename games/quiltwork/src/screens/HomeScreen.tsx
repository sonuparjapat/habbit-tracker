import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { shelfHeight } from '../components/Backdrop';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Patch } from '../components/Patch';
import { Btn, IconBtn, Screen, Split, T, TurnBtn } from '../components/ui';
import { LEVELS } from '../engine/quilt';
import { dailyDone, doneCount, totalStars, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onPlay: (num: number) => void; onLevels: () => void; onEndless: () => void; onDaily: () => void; onSettings: () => void; onLearn: () => void };

/** A little 3×3 quilt block for the title (one patch wears a button). */
const BLOCK = [1, 3, 5, 6, 2, 4, 3, 7, 1];

export function HomeScreen({ onPlay, onLevels, onEndless, onDaily, onSettings, onLearn }: Props) {
  const save = useSave();
  const stars = totalStars(save);
  const allDone = doneCount(save) >= LEVELS;
  const next = save.unlocked;
  const inProgress = save.level?.num === next && save.level.moves.length > 0;
  const done = dailyDone(save);
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return (
    // the buttons stay above the shelf scenery along the bottom
    <Screen scene="home" style={{ paddingBottom: insets.bottom + 8 + shelfHeight(width, height, true) }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
        <TurnBtn />
        <IconBtn icon="⚙" label="Settings" onPress={onSettings} />
      </View>
      <Split
        hero={
          <View style={styles.hero}>
            <Animated.View entering={FadeInDown.duration(400)} style={styles.block} accessibilityElementsHidden importantForAccessibility="no">
              {BLOCK.map((f, i) => (
                <Patch key={i} size={34} fabric={f} button={i === 4} />
              ))}
            </Animated.View>
            <Animated.Text entering={FadeInDown.delay(80).duration(400)} style={T.title} accessibilityRole="header">
              Quiltwork
            </Animated.Text>
            <Text style={[T.body, { textAlign: 'center', marginTop: 4 }]}>Fit the pieces. Stitch the lines.</Text>
            <Text style={styles.stars}>★ {stars} stars</Text>
          </View>
        }
        actions={
          <View style={{ gap: 12 }}>
            <Btn
              title={allDone ? 'All 600 quilts sewn!' : inProgress ? `Continue level ${next}` : `Level ${next}`}
              sub={allDone ? 'Replay any level' : `${doneCount(save)} of ${LEVELS} done`}
              onPress={() => (allDone ? onLevels() : onPlay(next))}
            />
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <Btn title="Endless" sub={save.endless && !save.endless.over ? 'Continue' : save.best ? `Best ${save.best}` : 'Score big'} kind="light" onPress={onEndless} style={{ flex: 1 }} />
              <Btn
                title="Daily quilt"
                sub={done ? `Done · streak ${save.daily.streak}` : save.daily.streak ? `Streak ${save.daily.streak}` : 'New every day'}
                kind="light"
                onPress={onDaily}
                style={{ flex: 1 }}
              />
            </View>
            <Btn title="All levels" kind="light" onPress={onLevels} />
            <Text style={styles.learn} onPress={onLearn} accessibilityRole="button">
              How to play ›
            </Text>
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 12 },
  block: { width: 34 * 3 + 16, flexDirection: 'row', flexWrap: 'wrap', padding: 8, borderRadius: 18, backgroundColor: C.hoop, boxShadow: `0 4px 0 ${C.hoopDark}`, marginBottom: 12 },
  stars: { fontFamily: FONT.bold, fontSize: 18, color: C.gold, marginTop: 12 },
  learn: { fontFamily: FONT.semi, fontSize: 16, color: C.accent, textAlign: 'center', textDecorationLine: 'underline', paddingVertical: 6 },
});

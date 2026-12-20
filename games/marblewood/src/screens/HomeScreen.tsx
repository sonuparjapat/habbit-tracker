import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { groundHeight } from '../components/Backdrop';
import { Btn, IconBtn, Screen, Split, T, TurnBtn } from '../components/ui';
import { LEVELS } from '../engine/maze';
import { dailyDone, doneCount, totalStars, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onPlay: (num: number) => void; onLevels: () => void; onDaily: () => void; onSettings: () => void; onLearn: () => void };

/** A tiny wooden maze for the title: walls, a hole, the cup and the marble. */
function MiniMaze() {
  const s = 26;
  const bar = (x: number, y: number, w: number, h: number) => <View style={{ position: 'absolute', left: x * s - 2, top: y * s - 2, width: w * s + 4, height: h * s + 4, borderRadius: 3, backgroundColor: C.wall }} />;
  return (
    <View style={styles.mini}>
      <View style={{ width: s * 4, height: s * 4, backgroundColor: C.floor, borderRadius: 6 }}>
        {bar(1, 0, 0, 3)}
        {bar(2, 1, 2, 0)}
        {bar(2, 1, 0, 2)}
        {bar(0, 3, 3, 0)}
        <View style={{ position: 'absolute', left: s * 3.2, top: s * 2.2, width: s * 0.6, height: s * 0.6, borderRadius: s, backgroundColor: C.hole }} />
        <View style={{ position: 'absolute', left: s * 3.15, top: s * 3.15, width: s * 0.7, height: s * 0.7, borderRadius: s, backgroundColor: C.accentDark, borderWidth: 2, borderColor: C.glow }} />
        <View style={{ position: 'absolute', left: s * 0.2, top: s * 0.2, width: s * 0.55, height: s * 0.55, borderRadius: s, backgroundColor: C.marble }}>
          <View style={{ position: 'absolute', left: 3, top: 3, width: 5, height: 4, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.8)' }} />
        </View>
      </View>
    </View>
  );
}

export function HomeScreen({ onPlay, onLevels, onDaily, onSettings, onLearn }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const stars = totalStars(save);
  const allDone = doneCount(save) >= LEVELS;
  const next = save.unlocked;
  const done = dailyDone(save);

  return (
    // the buttons stay above the forest along the bottom
    <Screen scene="home" style={{ paddingBottom: insets.bottom + 8 + groundHeight(width, height, true) }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
        <TurnBtn />
        <IconBtn icon="⚙" label="Settings" onPress={onSettings} />
      </View>
      <Split
        hero={
          <View style={styles.hero}>
            <Animated.View entering={FadeInDown.duration(400)} accessibilityElementsHidden importantForAccessibility="no">
              <MiniMaze />
            </Animated.View>
            <Animated.Text entering={FadeInDown.delay(80).duration(400)} style={T.title} accessibilityRole="header">
              Marblewood
            </Animated.Text>
            <Text style={[T.body, { textAlign: 'center', marginTop: 4 }]}>Tilt. Roll. Find the way.</Text>
            <Text style={styles.stars}>★ {stars} stars</Text>
          </View>
        }
        actions={
          <View style={{ gap: 12 }}>
            <Btn title={allDone ? 'All 600 mazes rolled!' : `Level ${next}`} sub={allDone ? 'Replay any maze' : `${doneCount(save)} of ${LEVELS} done`} onPress={() => (allDone ? onLevels() : onPlay(next))} />
            <Btn
              title="Daily maze"
              sub={done ? `Done today · streak ${save.daily.streak}` : save.daily.streak ? `Keep your ${save.daily.streak}-day streak going` : 'A new maze every day'}
              kind="light"
              onPress={onDaily}
            />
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
  mini: { padding: 9, borderRadius: 14, backgroundColor: C.frame, boxShadow: `0 4px 0 ${C.frameDark}`, marginBottom: 12, transform: [{ rotate: '-4deg' }] },
  stars: { fontFamily: FONT.bold, fontSize: 18, color: C.gold, marginTop: 12 },
  learn: { fontFamily: FONT.semi, fontSize: 16, color: C.accent, textAlign: 'center', textDecorationLine: 'underline', paddingVertical: 6 },
});

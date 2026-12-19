import { useMemo } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Board } from '../components/Board';
import { Btn, IconBtn, Screen, T, Split, TurnBtn } from '../components/ui';
import { replay } from '../engine/echo';
import { loadLevel } from '../engine/levels';
import { todayKey, totalStars, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onPlay: (level: number) => void; onLevels: () => void; onDaily: () => void; onSettings: () => void };

export function HomeScreen({ onPlay, onLevels, onDaily, onSettings }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const doneToday = save.daily.last === todayKey();
  // A real moment from level 3: an echo already holds a plate while you walk through the door
  const demo = useMemo(() => {
    const { data, level } = loadLevel(3);
    const echo = replay(level, [], data.sol[0]);
    const me = echo ? replay(level, [echo], data.sol[data.sol.length - 1]) : null;
    const t = Math.min(4, level.T);
    return { level, echo, runner: me ? me[t] : level.start, t };
  }, []);

  return (
    <Screen scene="home">
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 10 }}>
        <TurnBtn />
        <IconBtn icon="⚙" label="Settings" onPress={onSettings} />
      </View>
      <Split
        hero={
      <View style={styles.hero}>
        <Animated.Text entering={FadeInDown.duration(400)} style={T.title}>
          Echo Loop
        </Animated.Text>
        <Text style={[T.body, { textAlign: 'center', marginTop: 6 }]}>Team up with your past selves.</Text>
        <View style={{ marginTop: 22, transform: [{ rotate: '-4deg' }] }}>
          <Board level={demo.level} ghosts={demo.echo ? [demo.echo] : []} t={demo.t} runner={demo.runner} hintRun={null} symbols={save.settings.symbols} width={Math.min(width * 0.62, 260, height - 190)} />
        </View>
        <Text style={styles.stars}>★ {totalStars(save)} stars</Text>
      </View>
        }
        actions={
      <View style={{ gap: 12 }}>
        <Btn title={`Play level ${save.unlocked}`} onPress={() => onPlay(save.unlocked)} />
        <Btn
          title="Daily room"
          sub={doneToday ? `Done today · streak ${save.daily.streak}` : save.daily.streak ? `Keep your ${save.daily.streak}-day streak going` : 'A new room every day'}
          kind="light"
          onPress={onDaily}
        />
        <Btn title="All levels" kind="light" onPress={onLevels} />
      </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  stars: { fontFamily: FONT.semi, fontSize: 18, color: C.gold, marginTop: 22 },
});

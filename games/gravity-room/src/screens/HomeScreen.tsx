import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Room } from '../components/Room';
import { Btn, IconBtn, Screen, T, Split, TurnBtn } from '../components/ui';
import { levelInfo, prepareLevel } from '../engine/room';
import { todayKey, totalStars, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onPlay: (level: number) => void; onLevels: () => void; onDaily: () => void; onSettings: () => void };

export function HomeScreen({ onPlay, onLevels, onDaily, onSettings }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const doneToday = save.daily.last === todayKey();
  // A small room on the home screen (level 3 is a tidy example)
  const demo = useMemo(() => levelInfo(3), []);

  // Build the player's next level quietly while they look at the menu, so "Play" opens instantly
  useEffect(() => {
    const id = setTimeout(() => prepareLevel(save.unlocked), 700);
    return () => clearTimeout(id);
  }, [save.unlocked]);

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
          Gravity Room
        </Animated.Text>
        <Text style={[T.body, { textAlign: 'center', marginTop: 6 }]}>Turn the room. Roll the marble home.</Text>
        <View style={{ marginTop: 22, transform: [{ rotate: '-8deg' }] }}>
          <Room room={demo.room} turns={0} ball={demo.start.ball} crates={demo.start.crates} rollCells={0} outcome="ok" width={Math.min(width * 0.5, 220, height - 190)} bold={save.settings.bold} marble={0} />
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
  stars: { fontFamily: FONT.semi, fontSize: 18, color: C.accentDark, marginTop: 22 },
});

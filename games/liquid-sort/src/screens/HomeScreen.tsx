import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Glass } from '../components/Glass';
import { Btn, IconBtn, Screen, T, Split, TurnBtn } from '../components/ui';
import { prepareLevel } from '../engine/puzzle';
import { todayKey, totalStars, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onPlay: (level: number) => void; onLevels: () => void; onDaily: () => void; onSettings: () => void };

// Decorative glasses on the home screen
const SHOWCASE = [[0, 0, 1, 1], [2, 2, 2, 2], [3, 1, 1, 0], [4, 4, 4, 4]];

export function HomeScreen({ onPlay, onLevels, onDaily, onSettings }: Props) {
  const save = useSave();
  const doneToday = save.daily.last === todayKey();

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
          Sharbat Sort
        </Animated.Text>
        <Text style={[T.body, { textAlign: 'center', marginTop: 6 }]}>Pour until every glass holds one flavour</Text>
        <View style={styles.showcase}>
          {SHOWCASE.map((g, i) => (
            <Glass key={i} layers={g} width={54} selected={i === 2} complete={g.every((x) => x === g[0])} symbols={save.settings.symbols} onPress={() => onPlay(save.unlocked)} label="Play" />
          ))}
        </View>
        <Text style={styles.stars}>★ {totalStars(save)} stars</Text>
      </View>
        }
        actions={
      <View style={{ gap: 12 }}>
        <Btn title={`Play level ${save.unlocked}`} onPress={() => onPlay(save.unlocked)} />
        <Btn
          title="Daily sharbat"
          sub={doneToday ? `Done today · streak ${save.daily.streak}` : save.daily.streak ? `Keep your ${save.daily.streak}-day streak going` : 'A new puzzle every day'}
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
  showcase: { flexDirection: 'row', gap: 14, alignItems: 'flex-end', marginTop: 18 },
  stars: { fontFamily: FONT.semi, fontSize: 18, color: C.accentDark, marginTop: 18 },
});

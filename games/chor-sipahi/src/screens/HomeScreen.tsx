import { StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { Chit } from '../components/Chit';
import { Btn, IconBtn, Screen, Split, T, TurnBtn } from '../components/ui';
import { todayKey, totalStars, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onPlay: (level: number) => void; onLevels: () => void; onDaily: () => void; onFamily: () => void; onSettings: () => void };

export function HomeScreen({ onPlay, onLevels, onDaily, onFamily, onSettings }: Props) {
  const save = useSave();
  const doneToday = save.daily.last === todayKey();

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
          Chor Sipahi
        </Animated.Text>
        <Text style={[T.body, { textAlign: 'center', marginTop: 6 }]}>Raja, Mantri, Sipahi… find the Chor!</Text>
        <View style={styles.fan}>
          {([0, 1, 2, 3] as const).map((r, i) => (
            <View key={r} style={{ marginHorizontal: -3, transform: [{ rotate: `${(i - 1.5) * 9}deg` }, { translateY: Math.abs(i - 1.5) * 6 }] }}>
              <Chit role={r} faceUp width={70} />
            </View>
          ))}
        </View>
        <Text style={styles.stars}>★ {totalStars(save)} stars</Text>
      </View>
        }
        actions={
      <View style={{ gap: 12 }}>
        <Btn title={`Play table ${save.unlocked}`} sub="You against 3 clever computer players" onPress={() => onPlay(save.unlocked)} />
        <Btn title="Family game" sub="4 real players, one phone, no screen peeking" kind="light" onPress={onFamily} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Btn
            title="Daily table"
            sub={doneToday ? `Done · streak ${save.daily.streak}` : save.daily.streak ? `${save.daily.streak}-day streak` : 'New every day'}
            kind="light"
            onPress={onDaily}
            style={{ flex: 1, paddingHorizontal: 8 }}
          />
          <Btn title="All tables" kind="light" onPress={onLevels} style={{ flex: 1, paddingHorizontal: 8 }} />
        </View>
      </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  fan: { flexDirection: 'row', marginTop: 28, height: 120, alignItems: 'center' },
  stars: { fontFamily: FONT.semi, fontSize: 18, color: C.accentDark, marginTop: 18 },
});

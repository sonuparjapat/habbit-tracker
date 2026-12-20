import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useEffect } from 'react';
import { Btn, IconBtn, Screen, Split, T, TurnBtn } from '../components/ui';
import { NIGHTS } from '../engine/glow';
import { totalStars, todayKey, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onPlay: (night: number) => void; onNights: () => void; onEndless: () => void; onDaily: () => void; onShop: () => void; onSettings: () => void; onLearn: () => void };

/** A glowing hero with three orbs circling it (pure Reanimated, so this screen needs no graphics engine). */
function Hero() {
  const a = useSharedValue(0);
  useEffect(() => {
    a.value = withRepeat(withTiming(360, { duration: 5200, easing: Easing.linear }), -1, false);
  }, [a]);
  const ring = useAnimatedStyle(() => ({ transform: [{ rotate: `${a.value}deg` }] }));
  return (
    <View style={styles.hero} accessible accessibilityLabel="Your glowing hero">
      <View style={styles.halo} />
      <Animated.View style={[styles.ring, ring]}>
        {[0, 120, 240].map((deg) => (
          <View key={deg} style={[styles.orb, { transform: [{ rotate: `${deg}deg` }, { translateY: -64 }] }]} />
        ))}
      </Animated.View>
      <View style={styles.core}>
        <View style={styles.coreIn} />
      </View>
    </View>
  );
}

export function HomeScreen({ onPlay, onNights, onEndless, onDaily, onShop, onSettings, onLearn }: Props) {
  const save = useSave();
  const night = Math.min(NIGHTS, save.unlocked);
  const doneToday = save.daily.last === todayKey();
  const allCleared = save.unlocked > NIGHTS;
  const endlessOpen = save.unlocked > 3;
  return (
    <Screen scene="home">
      <View style={styles.bar}>
        <Text style={styles.coins} accessibilityLabel={`${save.coins} coins`}>
          ● {save.coins}
        </Text>
        <TurnBtn />
        <IconBtn icon="⚙" label="Settings" onPress={onSettings} />
      </View>
      <Split
        hero={
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.Text entering={FadeInDown.duration(400)} style={T.title}>
          Glow Survivors
        </Animated.Text>
        <Text style={[T.body, { textAlign: 'center', marginTop: 6 }]}>Outlast the night. Beat the boss.</Text>
        <Hero />
        <Text style={styles.stars}>★ {totalStars(save)} stars</Text>
      </View>
        }
        actions={
      <View style={{ gap: 12 }}>
        <Btn title={allCleared ? 'Replay night 12' : `Play night ${night}`} onPress={() => onPlay(night)} />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Btn
            title="Daily run"
            sub={doneToday ? `Done · ${save.daily.score} defeated` : save.daily.streak ? `${save.daily.streak}-day streak` : 'New every day'}
            kind="light"
            onPress={onDaily}
            style={{ flex: 1 }}
          />
          <Btn title="Endless" sub={endlessOpen ? (save.bestEndless ? `Best ${Math.floor(save.bestEndless / 60)}:${String(save.bestEndless % 60).padStart(2, '0')}` : 'How long can you last?') : 'Clear night 3'} kind="light" disabled={!endlessOpen} onPress={onEndless} style={{ flex: 1 }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Btn title="All nights" kind="light" onPress={onNights} style={{ flex: 1 }} />
          <Btn title="Upgrades" kind="light" onPress={onShop} style={{ flex: 1 }} />
        </View>
        <Text style={styles.learn} onPress={onLearn} accessibilityRole="button" accessibilityLabel="How to play: a coached night">
          How to play ›
        </Text>
      </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  learn: { alignSelf: 'center', fontFamily: FONT.semi, fontSize: 16, color: '#B9B4FF', textDecorationLine: 'underline', paddingVertical: 10, paddingHorizontal: 16 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  coins: { fontFamily: FONT.bold, fontSize: 20, color: C.gold },
  hero: { width: 180, height: 180, marginTop: 22, alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute', width: 170, height: 170, borderRadius: 85, backgroundColor: 'rgba(79,227,255,0.1)' },
  ring: { position: 'absolute', width: 10, height: 10, alignItems: 'center', justifyContent: 'center' },
  orb: { position: 'absolute', width: 18, height: 18, borderRadius: 9, backgroundColor: '#9CF3FF', boxShadow: '0 0 14px #4FE3FF' },
  core: { width: 58, height: 58, borderRadius: 29, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 36px #4FE3FF' },
  coreIn: { width: 42, height: 42, borderRadius: 21, backgroundColor: C.hero },
  stars: { fontFamily: FONT.semi, fontSize: 18, color: C.gold, marginTop: 22 },
});

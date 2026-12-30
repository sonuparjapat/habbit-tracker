import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInDown, interpolate, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { ASPHALT, CarShadow, CarShape, Tiles } from '../components/LotBoard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { groundHeight } from '../components/Backdrop';
import { Btn, IconBtn, Screen, Split, T, TurnBtn } from '../components/ui';
import { LEVELS } from '../engine/park';
import { dailyDone, doneCount, openCars, totalStars, useSave } from '../store';
import { nextStarCar, SKINS, skinById, TROPHIES, trophyState, trophyValue, type Skin } from '../garage';
import { play, vibrate } from '../sound';
import { C, FONT } from '../theme';

type Props = { onPlay: (num: number) => void; onLevels: () => void; onGarage: () => void; onDaily: () => void; onSettings: () => void; onLearn: () => void };

/** The title scene: a little car park where your red car drives past, stops and reverses neatly into the glowing bay, again and again. */
function MiniLot({ skin }: { skin: Skin }) {
  const still = useReducedMotion();
  const t = useSharedValue(0);
  useEffect(() => {
    if (!still) t.value = withRepeat(withTiming(1, { duration: 6500, easing: Easing.linear }), -1, false);
  }, [t, still]);
  // key poses of the car: [time, x, y, angle in degrees]
  const K = [
    [0, 150, 150, 0],
    [0.28, 150, 78, 0],
    [0.42, 132, 60, -40],
    [0.5, 126, 58, -50],
    [0.66, 101, 54, -18],
    [0.78, 95, 46, 0],
    [0.92, 95, 46, 0],
    [1, 150, 150, 0],
  ];
  // the car, and its shadow a little to the lower right of it. The clock is read inside useAnimatedStyle
  // itself (not in here), otherwise the animation would not notice that it changes.
  const at = (now: number, dx: number, dy: number) => {
    'worklet';
    const ts = K.map((k) => k[0]);
    return {
      opacity: now > 0.95 ? (1 - now) / 0.05 : now < 0.04 ? now / 0.04 : 1,
      transform: [
        { translateX: interpolate(now, ts, K.map((k) => k[1])) - 13 + dx },
        { translateY: interpolate(now, ts, K.map((k) => k[2])) - 24 + dy },
        { rotate: `${interpolate(now, ts, K.map((k) => k[3]))}deg` },
      ],
    };
  };
  const car = useAnimatedStyle(() => at(t.value, 0, 0)), shadow = useAnimatedStyle(() => at(t.value, 3, 4));
  const glow = useAnimatedStyle(() => ({ opacity: t.value > 0.78 && t.value < 0.93 ? 1 : 0.35 }));
  return (
    <View style={styles.mini}>
      <View style={{ width: 196, height: 176, borderRadius: 12, overflow: 'hidden' }}>
        <Tiles src={ASPHALT} w={196} h={176} tile={98} under="#5A616A" />
        <LinearGradient colors={['rgba(255,248,225,0.16)', 'rgba(255,248,225,0)', 'rgba(6,10,20,0.25)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        {[34, 68, 102, 136].map((x) => (
          <View key={x} style={{ position: 'absolute', left: x, top: 0, width: 3, height: 58, backgroundColor: C.paint, opacity: 0.9 }} />
        ))}
        <Animated.View style={[{ position: 'absolute', left: 71, top: 0, width: 31, height: 58, backgroundColor: 'rgba(61,139,232,0.5)', borderWidth: 2, borderColor: '#8FC2FF', boxShadow: '0 0 10px rgba(80,160,255,0.9)' }, glow]} />
        <View style={{ position: 'absolute', left: 41, top: 10 }}>
          <CarShadow len={46} wid={26} kind="suv" />
        </View>
        <View style={{ position: 'absolute', left: 38, top: 6 }}>
          <CarShape len={46} wid={26} color="#3B6FB6" body="suv" />
        </View>
        <View style={{ position: 'absolute', left: 109, top: 10 }}>
          <CarShadow len={46} wid={26} kind="taxi" />
        </View>
        <View style={{ position: 'absolute', left: 106, top: 6 }}>
          <CarShape len={46} wid={26} color="#F2C230" body="taxi" />
        </View>
        <View style={{ position: 'absolute', left: 7, top: 10 }}>
          <CarShadow len={46} wid={26} kind="hatch" />
        </View>
        <View style={{ position: 'absolute', left: 4, top: 6 }}>
          <CarShape len={46} wid={26} color="#F0F0EE" body="hatch" />
        </View>
        {/* painted arrow in the aisle */}
        <View style={{ position: 'absolute', left: 40, top: 112, alignItems: 'center', opacity: 0.55, transform: [{ rotate: '90deg' }] }}>
          <View style={{ width: 0, height: 0, borderLeftWidth: 8, borderRightWidth: 8, borderBottomWidth: 11, borderLeftColor: 'transparent', borderRightColor: 'transparent', borderBottomColor: C.paint }} />
          <View style={{ width: 4, height: 18, backgroundColor: C.paint }} />
        </View>
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, shadow]}>
          <CarShadow len={48} wid={26} kind={skin.body} />
        </Animated.View>
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, car]}>
          <CarShape len={48} wid={26} color={skin.color} body={skin.body} stripe={skin.stripe} />
        </Animated.View>
      </View>
    </View>
  );
}

export function HomeScreen({ onPlay, onLevels, onGarage, onDaily, onSettings, onLearn }: Props) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const stars = totalStars(save);
  const allDone = doneCount(save) >= LEVELS;
  const next = save.unlocked;
  const done = dailyDone(save);
  const skin = skinById(save.car);
  const nextCar = nextStarCar(stars);
  const medals = TROPHIES.reduce((a, t) => a + trophyState(t.id, trophyValue(save.stats, save.daily.bestStreak, t.id)).medals, 0);

  return (
    // the buttons stay above the city along the bottom
    <Screen scene="home" style={{ paddingBottom: insets.bottom + 8 + groundHeight(width, height, true) }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={styles.chip} accessibilityLabel={`${stars} stars`}>
          <Text style={styles.chipStar}>★</Text>
          <Text style={styles.chipText}>{stars}</Text>
        </View>
        <View style={styles.chip} accessibilityLabel={`Daily streak ${save.daily.streak} days`}>
          <Text style={{ fontSize: 15 }}>🔥</Text>
          <Text style={styles.chipText}>{save.daily.streak}</Text>
        </View>
        <View style={styles.chip} accessibilityLabel={`${medals} trophy medals`}>
          <Text style={{ fontSize: 15 }}>🏆</Text>
          <Text style={styles.chipText}>{medals}</Text>
        </View>
        <View style={{ flex: 1 }} />
        <TurnBtn />
        <IconBtn icon="⚙" label="Settings" onPress={onSettings} />
      </View>
      <Split
        hero={
          <View style={styles.hero}>
            <Animated.View entering={FadeInDown.duration(400)} accessibilityElementsHidden importantForAccessibility="no">
              <MiniLot skin={skin} />
            </Animated.View>
            <Animated.Text entering={FadeInDown.delay(80).duration(400)} style={T.title} accessibilityRole="header">
              Park <Text style={{ color: C.car }}>Pro</Text>
            </Animated.Text>
            <Text style={[T.body, { textAlign: 'center', marginTop: 4 }]}>Steer. Reverse. Park it perfectly.</Text>
          </View>
        }
        actions={
          <View style={{ gap: 12 }}>
            <Btn title={allDone ? 'All 600 levels parked!' : `Level ${next}`} sub={allDone ? 'Replay any level' : `${doneCount(save)} of ${LEVELS} done`} onPress={() => (allDone ? onLevels() : onPlay(next))} />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Btn title="Daily lot" sub={done ? '✓ Done today' : save.daily.streak ? `Keep the 🔥 ${save.daily.streak}` : 'New every day'} kind="light" onPress={onDaily} style={{ flex: 1, paddingHorizontal: 8 }} />
              <Btn title="Levels" sub={`${doneCount(save)} parked`} kind="light" onPress={onLevels} style={{ flex: 1, paddingHorizontal: 8 }} />
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Garage: your cars and trophies"
              onPress={() => {
                play('tap');
                vibrate.tap();
                onGarage();
              }}
              style={({ pressed }) => [styles.garage, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
              <LinearGradient colors={['#2E3B57', '#141B29']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
              <View style={{ transform: [{ rotate: '90deg' }], width: 56, height: 56, alignItems: 'center', justifyContent: 'center' }}>
                <CarShape len={52} wid={27} color={skin.color} body={skin.body} stripe={skin.stripe} />
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={styles.garageTitle}>
                  Garage <Text style={styles.garageSub}>· {openCars(save).length}/{SKINS.length} cars</Text>
                </Text>
                {nextCar ? (
                  <>
                    <Text style={styles.garageSub}>
                      Next: {nextCar.skin.name} · ★ {stars}/{nextCar.need}
                    </Text>
                    <View style={styles.track}>
                      <LinearGradient colors={['#FFD45A', '#F2A81B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, width: `${Math.max(4, nextCar.progress * 100)}%` }} />
                    </View>
                  </>
                ) : (
                  <Text style={styles.garageSub}>Every star car earned!</Text>
                )}
              </View>
              <Text style={styles.garageArrow}>›</Text>
            </Pressable>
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
  mini: { padding: 7, borderRadius: 18, backgroundColor: '#D6D1C6', boxShadow: '0 6px 0 #9E998E, 0 10px 18px rgba(20,30,45,0.25)', marginBottom: 14, transform: [{ rotate: '-3deg' }] },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,255,255,0.9)', borderRadius: 14, paddingHorizontal: 10, height: 34, boxShadow: '0 2px 0 rgba(60,50,40,0.15)' },
  chipStar: { fontSize: 16, color: '#F2B21B', fontFamily: FONT.bold },
  chipText: { fontFamily: FONT.bold, fontSize: 15, color: C.ink },
  garage: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 22, paddingVertical: 10, paddingHorizontal: 14, overflow: 'hidden', minHeight: 72, boxShadow: '0 5px 0 #0A0F18' },
  garageTitle: { fontFamily: FONT.bold, fontSize: 20, color: '#FFFFFF' },
  garageSub: { fontFamily: FONT.semi, fontSize: 13, color: '#C9D4E5' },
  garageArrow: { fontFamily: FONT.bold, fontSize: 30, color: '#FFD45A' },
  track: { height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.15)', overflow: 'hidden' },
  learn: { fontFamily: FONT.semi, fontSize: 16, color: C.accent, textAlign: 'center', textDecorationLine: 'underline', paddingVertical: 6 },
});

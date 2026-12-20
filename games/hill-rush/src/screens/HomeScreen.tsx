import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useEffect } from 'react';
import { Btn, IconBtn, Screen, T } from '../components/ui';
import { VEHICLES } from '../engine/hill';
import { describe } from '../missions';
import { todayKey, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onDrive: () => void; onDaily: () => void; onGarage: () => void; onSettings: () => void; onLearn: () => void };

/** A little jeep that bounces on its springs (pure Reanimated, so this screen needs no graphics engine). */
function Jeep({ color, trim }: { color: string; trim: string }) {
  const bob = useSharedValue(0);
  const spin = useSharedValue(0);
  useEffect(() => {
    bob.value = withRepeat(withSequence(withTiming(-5, { duration: 420, easing: Easing.inOut(Easing.quad) }), withTiming(2, { duration: 420, easing: Easing.inOut(Easing.quad) })), -1, true);
    spin.value = withRepeat(withTiming(360, { duration: 900, easing: Easing.linear }), -1, false);
  }, [bob, spin]);
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }, { rotate: `${bob.value * 0.35}deg` }] }));
  const wheel = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  return (
    <View style={styles.jeepBox} accessible accessibilityLabel="Your jeep">
      <Animated.View style={[styles.jeepBody, body]}>
        <View style={[styles.cabin, { backgroundColor: trim }]}>
          <View style={styles.window} />
        </View>
        <View style={[styles.hull, { backgroundColor: color }]} />
        <View style={styles.head} />
      </Animated.View>
      {[24, 112].map((x) => (
        <Animated.View key={x} style={[styles.wheel, { left: x }, wheel]}>
          <View style={styles.rim} />
          <View style={styles.spoke} />
        </Animated.View>
      ))}
    </View>
  );
}

export function HomeScreen({ onDrive, onDaily, onGarage, onSettings, onLearn }: Props) {
  const save = useSave();
  const doneToday = save.daily.last === todayKey();
  const def = VEHICLES[save.vehicle];
  const { width, height } = useWindowDimensions();
  const wide = width > height; // phone held sideways: put the picture on the left and the buttons on the right
  const title = (
    <View style={{ flex: wide ? 1 : 1, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.Text entering={FadeInDown.duration(400)} style={T.title}>
        Hill Rush
      </Animated.Text>
      <Text style={[T.body, { textAlign: 'center', marginTop: 6 }]}>Climb the hills. Fly off the ramps.</Text>
      <Jeep color={def.color} trim={def.trim} />
      <Text style={styles.total}>{Math.round(save.totalMetres).toLocaleString()} m driven in total</Text>
    </View>
  );
  const missions = (
    <View style={styles.missions} accessible accessibilityLabel="Missions">
      <Text style={styles.missionsHead}>MISSIONS</Text>
      {save.missions.slots.map((m, i) => (
        <View key={i} style={styles.missionRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.missionText}>{describe(m)}</Text>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${Math.min(100, (m.progress / m.target) * 100)}%` }]} />
            </View>
          </View>
          <Text style={styles.reward}>+{m.reward}</Text>
        </View>
      ))}
    </View>
  );
  const buttons = (
    <View style={{ gap: 12 }}>
      <Btn title="Drive" onPress={onDrive} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Btn
          title="Daily drive"
          sub={doneToday ? `Done · ${save.daily.score} m` : save.daily.streak ? `${save.daily.streak}-day streak` : 'New hill every day'}
          kind="light"
          onPress={onDaily}
          style={{ flex: 1 }}
        />
        <Btn title="Garage" sub="Upgrades and cars" kind="light" onPress={onGarage} style={{ flex: 1 }} />
        <Btn title="How to play" sub="A coached drive" kind="light" onPress={onLearn} style={{ flex: 1 }} />
      </View>
    </View>
  );
  return (
    <Screen scene="home">
      <View style={styles.bar}>
        <Text style={styles.coins} accessibilityLabel={`${save.coins} coins`}>
          ● {save.coins}
        </Text>
        <IconBtn icon="⚙" label="Settings" onPress={onSettings} />
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 20 }}>
          {title}
          <ScrollView style={{ flex: 1.1 }} contentContainerStyle={{ justifyContent: 'center', flexGrow: 1, paddingVertical: 6 }}>
            {missions}
            {buttons}
          </ScrollView>
        </View>
      ) : (
        <>
          {title}
          {missions}
          {buttons}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  coins: { fontFamily: FONT.bold, fontSize: 20, color: C.gold },
  jeepBox: { width: 180, height: 130, marginTop: 14 },
  jeepBody: { position: 'absolute', left: 16, top: 20, width: 148, height: 70 },
  hull: { position: 'absolute', left: 0, right: 0, top: 26, height: 34, borderRadius: 14 },
  cabin: { position: 'absolute', left: 38, top: 0, width: 74, height: 32, borderRadius: 10, zIndex: 1 },
  window: { position: 'absolute', left: 7, top: 6, right: 7, bottom: 4, borderRadius: 6, backgroundColor: 'rgba(91,127,168,0.75)' },
  head: { position: 'absolute', left: 60, top: -12, width: 22, height: 22, borderRadius: 11, backgroundColor: '#FFD3A6', zIndex: 0 },
  wheel: { position: 'absolute', top: 62, width: 46, height: 46, borderRadius: 23, backgroundColor: '#1B1B22', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#2B2B35' },
  rim: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#C9CEDA' },
  spoke: { position: 'absolute', width: 26, height: 4, backgroundColor: '#55596A' },
  missions: { backgroundColor: 'rgba(255,255,255,0.06)', borderRadius: 18, padding: 12, gap: 8, marginBottom: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.1)' },
  missionsHead: { fontFamily: FONT.bold, fontSize: 12, color: C.soft, letterSpacing: 2 },
  missionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  missionText: { fontFamily: FONT.semi, fontSize: 14, color: '#FFFFFF' },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.14)', marginTop: 4, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: C.good },
  reward: { fontFamily: FONT.bold, fontSize: 14, color: C.gold },
  total: { fontFamily: FONT.semi, fontSize: 16, color: C.soft, marginTop: 14 },
});

import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { MiniCar } from '../components/MiniCar';
import { IconBtn, Screen } from '../components/ui';
import { STAGES, VEHICLES, type VehicleKey } from '../engine/hill';
import { describe } from '../missions';
import { play, vibrate } from '../sound';
import { todayKey, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onDrive: () => void; onDaily: () => void; onGarage: () => void; onSettings: () => void; onLearn: () => void };

const VIEW = require('../../assets/places/home.webp');
const ROAD = require('../../assets/places/home-road.webp');
const ROAD_W = 512; // the road picture repeats after this many pixels

/** The title picture: an evening in the hills, with the road rolling by under your own car. */
function HillScene({ id }: { id: VehicleKey }) {
  const still = useReducedMotion();
  const go = useSharedValue(0);
  const puff = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    go.set(withRepeat(withTiming(1, { duration: 3800, easing: Easing.linear }), -1, false));
    puff.set(withRepeat(withTiming(1, { duration: 700, easing: Easing.out(Easing.quad) }), -1, false));
  }, [go, puff, still]);
  const road = useAnimatedStyle(() => ({ transform: [{ translateX: -ROAD_W * go.value }] }));
  const dust = useAnimatedStyle(() => ({ opacity: still ? 0 : 0.75 * (1 - puff.value), transform: [{ translateX: -46 * puff.value }, { translateY: -12 * puff.value }, { scale: 0.5 + puff.value }] }));
  return (
    <View style={styles.scene} accessible accessibilityLabel="Your car on the hills">
      <Image source={VIEW} fadeDuration={0} style={styles.view} />
      <Animated.View style={[styles.road, road]}>
        {[0, 1, 2].map((i) => (
          <Image key={i} source={ROAD} fadeDuration={0} style={{ width: ROAD_W, height: 170 }} />
        ))}
      </Animated.View>
      <Animated.View style={[styles.dust, dust]} />
      <View style={styles.car}>
        <MiniCar id={id} def={VEHICLES[id]} size={136} rolling />
      </View>
    </View>
  );
}

/** A compact square button with an icon, a name and a line under it. */
function Tile({ icon, title, sub, onPress, hot }: { icon: string; title: string; sub: string; onPress: () => void; hot?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}: ${sub}`}
      onPress={() => {
        play('tap');
        vibrate.tap();
        onPress();
      }}
      style={({ pressed }) => [styles.tile, hot && styles.tileHot, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
      <LinearGradient colors={['#2E4AA0', '#1A2B63']} style={StyleSheet.absoluteFill} />
      <Text style={styles.tileIcon}>{icon}</Text>
      <Text style={styles.tileTitle} numberOfLines={1}>
        {title}
      </Text>
      <Text style={styles.tileSub} numberOfLines={1}>
        {sub}
      </Text>
    </Pressable>
  );
}

export function HomeScreen({ onDrive, onDaily, onGarage, onSettings, onLearn }: Props) {
  const save = useSave();
  const doneToday = save.daily.last === todayKey();
  const { width, height } = useWindowDimensions();
  const wide = width > height; // phone held sideways: the picture on the left and the buttons on the right
  const best = Math.max(0, ...Object.values(save.best).map((n) => n ?? 0));
  const placesOpen = Object.values(STAGES).filter((s, i) => i === 0 || (save.best[Object.keys(STAGES)[i - 1] as keyof typeof STAGES] ?? 0) >= s.unlockAt).length;

  const logo = (
    <Animated.View entering={FadeInDown.duration(450)} style={{ alignItems: 'center' }}>
      <Text style={styles.logo}>
        HILL <Text style={{ color: C.accent }}>RUSH</Text>
      </Text>
      <Text style={styles.tag}>Climb the hills. Fly off the ramps.</Text>
    </Animated.View>
  );
  const picture = (
    <View style={{ flex: 1, gap: 10, justifyContent: 'center' }}>
      {logo}
      <HillScene id={save.vehicle} />
    </View>
  );
  const chips = (
    <View style={styles.chips}>
      <View style={styles.chip} accessibilityLabel={`${save.coins} coins`}>
        <View style={styles.coin} />
        <Text style={styles.chipText}>{save.coins.toLocaleString()}</Text>
      </View>
      <View style={styles.chip} accessibilityLabel={`Best ${best} metres`}>
        <Text style={styles.chipIcon}>🏁</Text>
        <Text style={styles.chipText}>{best} m</Text>
      </View>
      <View style={styles.chip} accessibilityLabel={`Daily streak ${save.daily.streak} days`}>
        <Text style={styles.chipIcon}>🔥</Text>
        <Text style={styles.chipText}>{save.daily.streak}</Text>
      </View>
    </View>
  );
  const missions = (
    <Animated.View entering={FadeInRight.delay(100).duration(400)} style={styles.missions} accessible accessibilityLabel="Missions">
      <Text style={styles.missionsHead}>MISSIONS</Text>
      {save.missions.slots.map((m, i) => {
        const frac = Math.min(1, m.progress / m.target);
        return (
          <View key={i} style={styles.missionRow}>
            <View style={[styles.check, frac >= 1 && { backgroundColor: C.good, borderColor: C.good }]}>{frac >= 1 ? <Text style={styles.checkMark}>✓</Text> : null}</View>
            <View style={{ flex: 1 }}>
              <Text style={styles.missionText} numberOfLines={1}>
                {describe(m)}
              </Text>
              <View style={styles.track}>
                <LinearGradient colors={['#5CF2A6', '#2BB673']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.max(3, frac * 100)}%` }]} />
              </View>
            </View>
            <View style={styles.reward}>
              <View style={[styles.coin, { width: 12, height: 12 }]} />
              <Text style={styles.rewardText}>{m.reward}</Text>
            </View>
          </View>
        );
      })}
    </Animated.View>
  );
  const drive = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Drive"
      onPress={() => {
        play('tap');
        vibrate.tap();
        onDrive();
      }}
      style={({ pressed }) => [styles.drive, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
      <LinearGradient colors={['#FFA25C', '#F2621F', '#C8460C']} locations={[0, 0.5, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.driveShine} />
      <Text style={styles.driveText}>DRIVE  ▶</Text>
      <Text style={styles.driveSub}>
        {placesOpen} of {Object.keys(STAGES).length} places open
      </Text>
    </Pressable>
  );
  const tiles = (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      <Tile icon="📅" title="Daily drive" sub={doneToday ? `Done · ${save.daily.score} m` : save.daily.streak ? `Keep the 🔥 ${save.daily.streak}` : 'New hill today'} onPress={onDaily} hot={!doneToday} />
      <Tile icon="🔧" title="Garage" sub="Cars & upgrades" onPress={onGarage} />
      <Tile icon="🎓" title="How to play" sub="Coached drive" onPress={onLearn} />
    </View>
  );
  return (
    <Screen scene="home">
      <View style={styles.bar}>
        {chips}
        <IconBtn icon="⚙" label="Settings" onPress={onSettings} />
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 18 }}>
          {picture}
          <ScrollView style={{ flex: 1.15 }} contentContainerStyle={{ justifyContent: 'center', flexGrow: 1, gap: 10, paddingVertical: 4 }}>
            {missions}
            {drive}
            {tiles}
          </ScrollView>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ gap: 12, paddingVertical: 8 }}>
          {picture}
          {missions}
          {drive}
          {tiles}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(10,18,45,0.6)', borderRadius: 14, paddingHorizontal: 10, height: 34, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  chipText: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
  chipIcon: { fontSize: 14 },
  coin: { width: 16, height: 16, borderRadius: 8, backgroundColor: C.gold, borderWidth: 2, borderColor: '#E59A00' },
  logo: { fontFamily: FONT.bold, fontSize: 40, color: '#FFFFFF', letterSpacing: 2, fontStyle: 'italic', textShadowColor: 'rgba(0,0,0,0.45)', textShadowOffset: { width: 0, height: 4 }, textShadowRadius: 0 },
  tag: { fontFamily: FONT.semi, fontSize: 14, color: C.soft, marginTop: -2 },
  scene: { height: 170, borderRadius: 24, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.15)', boxShadow: '0 10px 22px rgba(0,0,0,0.4)' },
  view: { position: 'absolute', left: 0, top: 0, width: 600, height: 170 },
  road: { position: 'absolute', left: 0, top: 0, width: ROAD_W * 3, height: 170, flexDirection: 'row' },
  car: { position: 'absolute', left: '14%', bottom: 27 },
  dust: { position: 'absolute', left: '15%', bottom: 24, width: 20, height: 20, borderRadius: 10, backgroundColor: 'rgba(226,200,160,0.55)', boxShadow: '0 0 12px 6px rgba(226,200,160,0.6)' },
  missions: { backgroundColor: 'rgba(10,18,45,0.55)', borderRadius: 20, paddingHorizontal: 12, paddingVertical: 9, gap: 6, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  missionsHead: { fontFamily: FONT.bold, fontSize: 12, color: C.gold, letterSpacing: 2 },
  missionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  check: { width: 20, height: 20, borderRadius: 6, borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
  checkMark: { fontFamily: FONT.bold, fontSize: 12, color: '#0E1B40' },
  missionText: { fontFamily: FONT.semi, fontSize: 14, color: '#FFFFFF' },
  track: { height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.14)', marginTop: 4, overflow: 'hidden' },
  fill: { height: 7, borderRadius: 4 },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,200,61,0.15)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  rewardText: { fontFamily: FONT.bold, fontSize: 13, color: C.gold },
  drive: { height: 62, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 0 #8A3208, 0 10px 18px rgba(0,0,0,0.35)' },
  driveShine: { position: 'absolute', left: 14, right: 14, top: 5, height: 22, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)' },
  driveText: { fontFamily: FONT.bold, fontSize: 26, color: '#FFFFFF', letterSpacing: 2, textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  driveSub: { fontFamily: FONT.semi, fontSize: 12, color: '#FFE3D1', marginTop: -2 },
  tile: { flex: 1, height: 78, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', boxShadow: '0 4px 0 #0B1433' },
  tileHot: { borderColor: C.gold, borderWidth: 2 },
  tileIcon: { fontSize: 20 },
  tileTitle: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF', marginTop: 2 },
  tileSub: { fontFamily: FONT.body, fontSize: 11, color: C.soft, paddingHorizontal: 4 },
});

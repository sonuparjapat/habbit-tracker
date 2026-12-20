import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, FadeInDown, FadeInRight, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { IconBtn, Screen } from '../components/ui';
import { STAGES, VEHICLES } from '../engine/hill';
import { describe } from '../missions';
import { play, vibrate } from '../sound';
import { todayKey, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onDrive: () => void; onDaily: () => void; onGarage: () => void; onSettings: () => void; onLearn: () => void };

/** The title picture: a sunset over rolling hills, with your car bouncing along and kicking up dust. */
function HillScene({ color, trim }: { color: string; trim: string }) {
  const still = useReducedMotion();
  const bob = useSharedValue(0);
  const spin = useSharedValue(0);
  const drift = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    bob.set(withRepeat(withSequence(withTiming(-6, { duration: 380, easing: Easing.inOut(Easing.quad) }), withTiming(1, { duration: 380, easing: Easing.inOut(Easing.quad) })), -1, true));
    spin.set(withRepeat(withTiming(360, { duration: 700, easing: Easing.linear }), -1, false));
    drift.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.out(Easing.quad) }), -1, false));
  }, [bob, spin, drift, still]);
  const body = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }, { rotate: `${-4 + bob.value * 0.5}deg` }] }));
  const wheel = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  const dust = useAnimatedStyle(() => ({ opacity: 0.7 * (1 - drift.value), transform: [{ translateX: -40 * drift.value }, { translateY: -14 * drift.value }, { scale: 0.6 + drift.value }] }));
  const dark = '#000000';
  return (
    <View style={styles.scene} accessible accessibilityLabel="Your car on the hills">
      <LinearGradient colors={['#2A1B5C', '#C2456B', '#FFB067']} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      {/* sun with a soft glow */}
      <View style={[styles.sunGlow, { width: 110, height: 110, borderRadius: 55, right: 34, top: 6 }]} />
      <View style={[styles.sun, { right: 59, top: 31 }]} />
      {/* far and near hills */}
      <View style={[styles.hill, { left: -60, bottom: 30, width: 260, height: 110, backgroundColor: '#6B3A7A' }]} />
      <View style={[styles.hill, { right: -90, bottom: 20, width: 300, height: 100, backgroundColor: '#7A3F7E' }]} />
      <View style={[styles.hill, { left: -40, right: -40, bottom: -150, height: 230, borderRadius: 400, overflow: 'hidden' }]}>
        <LinearGradient colors={['#5FCB5C', '#2F8C3E']} style={StyleSheet.absoluteFill} />
      </View>
      <View style={[styles.hill, { left: -40, right: -40, bottom: -175, height: 230, borderRadius: 400, overflow: 'hidden' }]}>
        <LinearGradient colors={['#8A5A2B', '#4E3016']} style={StyleSheet.absoluteFill} />
      </View>
      {/* the car */}
      <View style={styles.car}>
        <Animated.View style={[styles.dust, dust]} />
        <Animated.View style={[{ position: 'absolute', left: 10, top: 6, width: 150, height: 74 }, body]}>
          {/* helmet and driver */}
          <View style={styles.helmet}>
            <View style={[styles.helmetStripe, { backgroundColor: color }]} />
            <View style={styles.visor} />
          </View>
          <View style={styles.cabin}>
            <LinearGradient colors={[trim, color]} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={['#9FD3FF', '#3E6E9E']} style={styles.glass} />
          </View>
          <View style={styles.hull}>
            <LinearGradient colors={['#FFFFFF', color, dark]} locations={[0, 0.35, 1.6]} style={StyleSheet.absoluteFill} />
            <View style={styles.shine} />
            <View style={[styles.stripe, { backgroundColor: trim }]} />
            <View style={styles.head} />
            <View style={styles.tail} />
          </View>
        </Animated.View>
        {[20, 114].map((x) => (
          <Animated.View key={x} style={[styles.wheel, { left: x }, wheel]}>
            <View style={styles.rim}>
              {[0, 72, 144, 216, 288].map((a) => (
                <View key={a} style={[styles.spoke, { transform: [{ rotate: `${a}deg` }, { translateY: -6 }] }]} />
              ))}
              <View style={styles.hub} />
            </View>
          </Animated.View>
        ))}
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
  const def = VEHICLES[save.vehicle];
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
      <HillScene color={def.color} trim={def.trim} />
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
  sunGlow: { position: 'absolute', backgroundColor: 'rgba(255,220,150,0.25)' },
  sun: { position: 'absolute', width: 60, height: 60, borderRadius: 30, backgroundColor: '#FFE9A8', boxShadow: '0 0 30px rgba(255,220,140,0.9)' },
  hill: { position: 'absolute', borderRadius: 200 },
  car: { position: 'absolute', left: '12%', bottom: 18, width: 170, height: 110, transform: [{ scale: 0.78 }] },
  dust: { position: 'absolute', left: 0, bottom: 4, width: 34, height: 34, borderRadius: 17, backgroundColor: '#E8C79A' },
  helmet: { position: 'absolute', left: 62, top: -14, width: 30, height: 30, borderRadius: 15, backgroundColor: '#FFFFFF', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(0,0,0,0.25)' },
  helmetStripe: { position: 'absolute', left: 8, top: 0, bottom: 0, width: 6 },
  visor: { position: 'absolute', right: 2, top: 9, width: 14, height: 10, borderRadius: 4, backgroundColor: '#1F2A44' },
  cabin: { position: 'absolute', left: 36, top: 6, width: 76, height: 32, borderRadius: 10, overflow: 'hidden' },
  glass: { position: 'absolute', left: 8, right: 8, top: 5, bottom: 4, borderRadius: 6 },
  hull: { position: 'absolute', left: 0, right: 0, top: 32, height: 34, borderRadius: 14, overflow: 'hidden' },
  shine: { position: 'absolute', left: 12, right: 12, top: 4, height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.35)' },
  stripe: { position: 'absolute', left: 6, right: 6, top: 17, height: 6, opacity: 0.85 },
  head: { position: 'absolute', right: 3, top: 10, width: 9, height: 9, borderRadius: 5, backgroundColor: '#FFF8C0' },
  tail: { position: 'absolute', left: 2, top: 11, width: 6, height: 8, borderRadius: 3, backgroundColor: '#FF3B3B' },
  wheel: { position: 'absolute', top: 64, width: 40, height: 40, borderRadius: 20, backgroundColor: '#17171D', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: '#2C2C36' },
  rim: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#D5DAE3', alignItems: 'center', justifyContent: 'center' },
  spoke: { position: 'absolute', width: 3, height: 10, borderRadius: 2, backgroundColor: '#6B7282' },
  hub: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#3B404C' },
  missions: { backgroundColor: 'rgba(10,18,45,0.55)', borderRadius: 20, padding: 12, gap: 8, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  missionsHead: { fontFamily: FONT.bold, fontSize: 12, color: C.gold, letterSpacing: 2 },
  missionRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  check: { width: 20, height: 20, borderRadius: 6, borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)', alignItems: 'center', justifyContent: 'center' },
  checkMark: { fontFamily: FONT.bold, fontSize: 12, color: '#0E1B40' },
  missionText: { fontFamily: FONT.semi, fontSize: 14, color: '#FFFFFF' },
  track: { height: 7, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.14)', marginTop: 4, overflow: 'hidden' },
  fill: { height: 7, borderRadius: 4 },
  reward: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: 'rgba(255,200,61,0.15)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  rewardText: { fontFamily: FONT.bold, fontSize: 13, color: C.gold },
  drive: { height: 66, borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', boxShadow: '0 6px 0 #8A3208, 0 10px 18px rgba(0,0,0,0.35)' },
  driveShine: { position: 'absolute', left: 14, right: 14, top: 5, height: 22, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.18)' },
  driveText: { fontFamily: FONT.bold, fontSize: 26, color: '#FFFFFF', letterSpacing: 2, textShadowColor: 'rgba(0,0,0,0.3)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 2 },
  driveSub: { fontFamily: FONT.semi, fontSize: 12, color: '#FFE3D1', marginTop: -2 },
  tile: { flex: 1, height: 78, borderRadius: 18, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', boxShadow: '0 4px 0 #0B1433' },
  tileHot: { borderColor: C.gold, borderWidth: 2 },
  tileIcon: { fontSize: 20 },
  tileTitle: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF', marginTop: 2 },
  tileSub: { fontFamily: FONT.body, fontSize: 11, color: C.soft, paddingHorizontal: 4 },
});

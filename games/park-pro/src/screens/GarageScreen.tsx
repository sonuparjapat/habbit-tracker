import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, FadeIn, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { CarShape } from '../components/LotBoard';
import { Btn, IconBtn, Screen, T, TurnBtn, useWide } from '../components/ui';
import { MEDAL_COLORS, MEDALS, needText, SKINS, skinById, TROPHIES, trophyState, trophyValue, type Skin } from '../garage';
import { play, vibrate } from '../sound';
import { openCars, selectCar, totalStars, useSave } from '../store';
import { C, FONT } from '../theme';

/** The showroom: the chosen car turns slowly on a lit turntable. */
function Showroom({ skin, open }: { skin: Skin; open: boolean }) {
  const still = useReducedMotion();
  const spin = useSharedValue(0);
  useEffect(() => {
    if (!still) spin.set(withRepeat(withTiming(360, { duration: 9000, easing: Easing.linear }), -1, false));
  }, [spin, still]);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));
  return (
    <View style={styles.show}>
      <LinearGradient colors={['#253049', '#0E1320']} style={StyleSheet.absoluteFill} />
      {/* spotlight from above and the lit floor */}
      <LinearGradient colors={['rgba(255,236,170,0.35)', 'rgba(255,236,170,0)']} style={styles.beam} />
      <View style={styles.floor} />
      <View style={styles.floorGlow} />
      <Animated.View style={[styles.table, turn]}>
        <View style={styles.tableRing} />
        <CarShape len={118} wid={60} color={open ? skin.color : '#39404A'} body={skin.body} stripe={open ? skin.stripe : undefined} />
      </Animated.View>
      {!open ? (
        <View style={styles.lockBadge}>
          <Text style={styles.lockText}>🔒 {needText(skin)}</Text>
        </View>
      ) : null}
    </View>
  );
}

/** Earned cars and trophies. Every car is earned by playing; nothing is for sale. */
export function GarageScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const wide = useWide();
  const open = openCars(save);
  const [look, setLook] = useState(save.car);
  const skin = skinById(look);
  const isOpen = open.includes(skin.id);
  const stars = totalStars(save);
  const perRow = wide ? 6 : 3;

  const pick = (k: Skin) => {
    play('tap');
    vibrate.tap();
    setLook(k.id);
  };

  const cars = (
    <View style={styles.grid}>
      {SKINS.map((k) => {
        const on = open.includes(k.id);
        const chosen = save.car === k.id;
        return (
          <Pressable
            key={k.id}
            accessibilityRole="button"
            accessibilityLabel={`${k.name}${on ? (chosen ? ', driving' : '') : `, locked: ${needText(k)}`}`}
            onPress={() => pick(k)}
            style={[styles.tile, { width: `${100 / perRow - 2.5}%` }, look === k.id && styles.tileLook, chosen && styles.tileChosen]}>
            <LinearGradient colors={on ? ['#2E3B57', '#18202F'] : ['#252A33', '#15181E']} style={StyleSheet.absoluteFill} />
            <View style={{ transform: [{ rotate: '90deg' }], height: 52, justifyContent: 'center' }}>
              <CarShape len={48} wid={25} color={on ? k.color : '#3A414B'} body={k.body} stripe={on ? k.stripe : undefined} />
            </View>
            <Text numberOfLines={2} style={[styles.tileName, !on && { color: '#8A939E' }]}>
              {on ? k.name : `🔒 ${needText(k)}`}
            </Text>
            {chosen ? <Text style={styles.tick}>✓</Text> : null}
          </Pressable>
        );
      })}
    </View>
  );

  const trophies = (
    <View style={{ gap: 10 }}>
      {TROPHIES.map((t) => {
        const st = trophyState(t.id, trophyValue(save.stats, save.daily.bestStreak, t.id));
        const frac = st.next ? (st.value - st.prev) / (st.next - st.prev) : 1;
        return (
          <View key={t.id} style={styles.trophy}>
            <View style={{ flexDirection: 'row', gap: 4 }}>
              {[0, 1, 2].map((m) => (
                <View key={m} accessibilityLabel={MEDALS[m]} style={[styles.medal, { backgroundColor: m < st.medals ? MEDAL_COLORS[m] : '#DDE3E8' }]}>
                  <Text style={[styles.medalStar, { color: m < st.medals ? '#FFFFFF' : '#B8C1C9' }]}>★</Text>
                </View>
              ))}
            </View>
            <View style={{ flex: 1, gap: 3 }}>
              <Text style={styles.trophyName}>{t.name}</Text>
              <Text style={styles.trophyWhat}>
                {t.what} · {st.next ? `${st.value}/${st.next}` : `${st.value} · all medals!`}
              </Text>
              <View style={styles.track}>
                <LinearGradient colors={['#FFD45A', '#F2A81B']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={[styles.fill, { width: `${Math.max(3, Math.min(100, frac * 100))}%` }]} />
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={T.h2}>Garage</Text>
          <Text style={styles.sub}>
            {open.length} of {SKINS.length} cars · ★ {stars}
          </Text>
        </View>
        <TurnBtn />
      </View>
      <ScrollView style={{ flex: 1, marginTop: 10 }} contentContainerStyle={{ gap: 14, paddingBottom: 20 }}>
        <View style={wide ? { flexDirection: 'row', gap: 14 } : { gap: 12 }}>
          <View style={wide ? { width: 300, gap: 10 } : { gap: 10 }}>
            <Showroom skin={skin} open={isOpen} />
            <Animated.View key={skin.id} entering={FadeIn.duration(250)} style={styles.nameRow}>
              <Text style={styles.carName}>{skin.name}</Text>
              {save.car === skin.id ? (
                <Text style={styles.driving}>✓ Driving</Text>
              ) : isOpen ? (
                <Btn title="Drive this car" onPress={() => selectCar(skin.id)} style={{ minHeight: 44, paddingVertical: 8 }} />
              ) : (
                <Text style={styles.howTo}>Earn it: {needText(skin)}</Text>
              )}
            </Animated.View>
          </View>
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={styles.section}>Your cars</Text>
            {cars}
          </View>
        </View>
        <Text style={styles.section}>Trophies</Text>
        {trophies}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sub: { fontFamily: FONT.semi, fontSize: 13, color: C.soft },
  section: { fontFamily: FONT.bold, fontSize: 18, color: C.ink },
  show: { height: 210, borderRadius: 24, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', boxShadow: '0 8px 18px rgba(10,20,35,0.35)' },
  beam: { position: 'absolute', top: -40, width: 260, height: 260, borderRadius: 130, opacity: 0.8 },
  floor: { position: 'absolute', bottom: 18, width: 230, height: 60, borderRadius: 115, backgroundColor: 'rgba(255,255,255,0.06)' },
  floorGlow: { position: 'absolute', top: 40, width: 170, height: 150, borderRadius: 85, backgroundColor: 'rgba(255,230,160,0.08)', boxShadow: '0 0 40px rgba(255,220,140,0.25)' },
  table: { width: 150, height: 150, alignItems: 'center', justifyContent: 'center' },
  tableRing: { position: 'absolute', width: 150, height: 150, borderRadius: 75, borderWidth: 2, borderColor: 'rgba(255,212,90,0.35)', backgroundColor: 'rgba(255,255,255,0.04)' },
  lockBadge: { position: 'absolute', bottom: 10, backgroundColor: 'rgba(0,0,0,0.55)', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 5 },
  lockText: { fontFamily: FONT.bold, fontSize: 14, color: '#FFD45A' },
  nameRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: 18, paddingVertical: 8, paddingHorizontal: 14 },
  carName: { fontFamily: FONT.bold, fontSize: 20, color: C.ink, flexShrink: 1 },
  driving: { fontFamily: FONT.bold, fontSize: 15, color: C.good },
  howTo: { fontFamily: FONT.semi, fontSize: 14, color: C.gold, flexShrink: 1, textAlign: 'right' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { height: 100, borderRadius: 16, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', gap: 2, borderWidth: 2, borderColor: 'transparent' },
  tileLook: { borderColor: '#8FC2FF' },
  tileChosen: { borderColor: '#FFD45A', boxShadow: '0 0 10px rgba(255,212,90,0.6)' },
  tileName: { fontFamily: FONT.semi, fontSize: 11, lineHeight: 13, color: '#FFFFFF', paddingHorizontal: 4, textAlign: 'center' },
  tick: { position: 'absolute', top: 4, right: 7, fontFamily: FONT.bold, fontSize: 14, color: '#FFD45A' },
  trophy: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF', borderRadius: 18, padding: 12, boxShadow: '0 3px 0 rgba(60,50,40,0.12)' },
  medal: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  medalStar: { fontFamily: FONT.bold, fontSize: 14 },
  trophyName: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  trophyWhat: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  track: { height: 8, borderRadius: 4, backgroundColor: '#E3E8EC', overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
});

import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { MiniCar } from '../components/MiniCar';
import { IconBtn, Screen } from '../components/ui';
import { UPGRADES, UPGRADE_MAX, VEHICLES, VEHICLE_KEYS, upgradeCost, type VehicleDef } from '../engine/hill';
import { play, vibrate } from '../sound';
import { buyUpgrade, chooseVehicle, useSave } from '../store';
import { C, FONT } from '../theme';

const UP_ICON: Record<string, string> = { engine: '⚙️', tyres: '⭕', suspension: '🌀', tank: '⛽' };

/** One stat bar in the showroom (power, speed, grip), filled out of the best car's value. */
function Stat({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <View style={styles.statRow}>
      <Text style={styles.statLabel}>{label}</Text>
      <View style={styles.statTrack}>
        <LinearGradient colors={['#4FE3FF', '#5CF2A6']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 8, borderRadius: 4, width: `${Math.round((value / max) * 100)}%` }} />
      </View>
    </View>
  );
}

const MAX = { torque: Math.max(...VEHICLE_KEYS.map((k) => VEHICLES[k].torque)), speed: Math.max(...VEHICLE_KEYS.map((k) => VEHICLES[k].speed)), grip: Math.max(...VEHICLE_KEYS.map((k) => VEHICLES[k].friction)) };
const statsOf = (v: VehicleDef) => (
  <View style={{ alignSelf: 'stretch', gap: 6 }}>
    <Stat label="Power" value={v.torque} max={MAX.torque} />
    <Stat label="Speed" value={v.speed} max={MAX.speed} />
    <Stat label="Grip" value={v.friction} max={MAX.grip} />
  </View>
);

/** Spend coins on cars and on upgrades. Upgrades apply to whichever car you drive. */
export function GarageScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const wide = width > height;
  const v = VEHICLES[save.vehicle];

  // the showroom: your car on a lit turntable
  const showroom = (
    <View style={[styles.showroom, wide ? { flex: 0.9 } : { height: 300 }]}>
      <LinearGradient colors={['#2B2160', '#141236']} style={StyleSheet.absoluteFill} />
      {/* soft light on the wall behind the car */}
      <View style={styles.wallLight} />
      <Text style={styles.showName}>{v.name}</Text>
      <Text style={styles.showBlurb}>
        {v.blurb}
        {v.drive4 ? ' · 4×4' : ''}
      </Text>
      <View style={styles.stage}>
        <View style={styles.turntable}>
          <LinearGradient colors={['#A79BFF', '#4A3FA8', '#2A2468']} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['#8F82F0', '#5A4DC0']} style={styles.tableTop} />
        </View>
        <Animated.View key={save.vehicle} entering={ZoomIn.springify()} style={{ position: 'absolute', bottom: 20 }}>
          <MiniCar id={save.vehicle} def={v} size={190} rolling />
        </Animated.View>
      </View>
      {statsOf(v)}
    </View>
  );

  const list = (
    <ScrollView style={wide ? { flex: 1.2 } : undefined} contentContainerStyle={{ gap: 10, paddingBottom: 12 }}>
      <Text style={styles.head}>Cars</Text>
      <View style={styles.carGrid}>
        {VEHICLE_KEYS.map((k) => {
          const d = VEHICLES[k];
          const owned = save.owned.includes(k);
          const chosen = save.vehicle === k;
          const can = owned || save.coins >= d.cost;
          return (
            <Pressable
              key={k}
              accessibilityRole="button"
              accessibilityLabel={chosen ? `${d.name} is selected` : owned ? `Select ${d.name}` : `Buy ${d.name} for ${d.cost} coins`}
              disabled={!can || chosen}
              onPress={() => {
                if (chooseVehicle(k)) {
                  play('levelup');
                  vibrate.tap();
                }
              }}
              style={({ pressed }) => [styles.carCard, chosen && styles.carChosen, { transform: [{ scale: pressed ? 0.96 : 1 }] }]}>
              <LinearGradient colors={chosen ? ['#3A3290', '#1E1A55'] : ['#26408F', '#16245A']} style={StyleSheet.absoluteFill} />
              <View style={[{ height: 62, justifyContent: 'flex-end' }, !owned && { opacity: can ? 0.9 : 0.45 }]}>
                <MiniCar id={k} def={d} size={92} />
              </View>
              <Text style={styles.carName} numberOfLines={1}>
                {d.name}
              </Text>
              <View style={[styles.tag, chosen ? styles.tagUsing : owned ? styles.tagOwned : can ? styles.tagBuy : styles.tagLocked]}>
                <Text style={[styles.tagText, chosen || owned ? { color: '#FFFFFF' } : null]}>{chosen ? '✓ Driving' : owned ? 'Select' : `● ${d.cost}`}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.head}>Upgrades · for every car</Text>
      {UPGRADES.map((u) => {
        const level = save.levels[u.key];
        const full = level >= UPGRADE_MAX;
        const cost = full ? 0 : upgradeCost(level);
        const can = !full && save.coins >= cost;
        return (
          <View key={u.key} style={styles.card}>
            <View style={styles.upIcon}>
              <Text style={{ fontSize: 22 }}>{UP_ICON[u.key]}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>
                {u.name} <Text style={styles.lvl}>Lv {level}</Text>
              </Text>
              <Text style={styles.hint}>{u.hint}</Text>
              <View style={styles.pips}>
                {Array.from({ length: UPGRADE_MAX }, (_, i) => (
                  <View key={i} style={[styles.pip, i < level ? styles.pipOn : null]} />
                ))}
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={full ? `${u.name} is maxed` : `Buy ${u.name} for ${cost} coins`}
              disabled={!can}
              onPress={() => {
                if (buyUpgrade(u.key)) {
                  play('levelup');
                  vibrate.tap();
                }
              }}
              style={({ pressed }) => [styles.buy, { opacity: can ? 1 : 0.45, transform: [{ scale: pressed ? 0.95 : 1 }] }]}>
              <LinearGradient colors={full ? ['#5CF2A6', '#2BB673'] : ['#FFD36B', '#FF9A2E']} style={[StyleSheet.absoluteFill, { borderRadius: 16 }]} />
              <Text style={styles.buyText}>{full ? 'MAX' : `● ${cost}`}</Text>
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <Text style={styles.title}>GARAGE</Text>
        <View style={styles.coinChip} accessibilityLabel={`${save.coins} coins`}>
          <View style={styles.coin} />
          <Text style={styles.coinText}>{save.coins.toLocaleString()}</Text>
        </View>
      </View>
      {wide ? (
        <View style={{ flex: 1, flexDirection: 'row', gap: 16, marginTop: 8 }}>
          {showroom}
          {list}
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ gap: 12, paddingTop: 10 }}>
          {showroom}
          {list}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: FONT.bold, fontSize: 24, color: '#FFFFFF', letterSpacing: 3, fontStyle: 'italic' },
  coinChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(10,18,45,0.6)', borderRadius: 14, paddingHorizontal: 12, height: 36, borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  coin: { width: 16, height: 16, borderRadius: 8, backgroundColor: C.gold, borderWidth: 2, borderColor: '#E59A00' },
  coinText: { fontFamily: FONT.bold, fontSize: 16, color: '#FFFFFF' },
  showroom: { borderRadius: 24, overflow: 'hidden', padding: 14, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  wallLight: { position: 'absolute', top: '52%', width: 60, height: 10, borderRadius: 30, backgroundColor: 'rgba(176,160,255,0.3)', boxShadow: '0 0 80px 70px rgba(176,160,255,0.3)' },
  showName: { fontFamily: FONT.bold, fontSize: 22, color: '#FFFFFF' },
  showBlurb: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  stage: { flex: 1, minHeight: 110, alignSelf: 'stretch', alignItems: 'center', justifyContent: 'flex-end' },
  turntable: { width: 220, height: 38, borderRadius: 110, overflow: 'hidden', boxShadow: '0 0 26px rgba(124,108,255,0.6)', marginBottom: 2 },
  tableTop: { position: 'absolute', left: 5, right: 5, top: 2, height: 29, borderRadius: 110 },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  statLabel: { width: 52, fontFamily: FONT.semi, fontSize: 13, color: C.soft },
  statTrack: { flex: 1, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  head: { fontFamily: FONT.bold, fontSize: 13, color: C.gold, letterSpacing: 2, textTransform: 'uppercase' },
  carGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  carCard: { flexGrow: 1, flexBasis: '45%', borderRadius: 18, overflow: 'hidden', alignItems: 'center', padding: 8, gap: 3, borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)' },
  carChosen: { borderColor: C.accent, borderWidth: 2 },
  carName: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
  tag: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  tagUsing: { backgroundColor: 'rgba(255,138,61,0.3)' },
  tagOwned: { backgroundColor: 'rgba(255,255,255,0.14)' },
  tagBuy: { backgroundColor: C.gold },
  tagLocked: { backgroundColor: 'rgba(255,200,61,0.45)' },
  tagText: { fontFamily: FONT.bold, fontSize: 14, color: '#2A1000' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: 'rgba(26,43,99,0.85)', borderRadius: 18, padding: 12, borderWidth: 1, borderColor: C.cardLight },
  upIcon: { width: 46, height: 46, borderRadius: 14, backgroundColor: 'rgba(255,255,255,0.08)', alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: FONT.bold, fontSize: 17, color: '#FFFFFF' },
  lvl: { fontFamily: FONT.semi, fontSize: 13, color: C.hero },
  hint: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  pips: { flexDirection: 'row', gap: 4, marginTop: 6 },
  pip: { flex: 1, maxWidth: 22, height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.14)' },
  pipOn: { backgroundColor: C.accent, boxShadow: '0 0 6px rgba(255,138,61,0.7)' },
  buy: { borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, minWidth: 84, alignItems: 'center', overflow: 'hidden', boxShadow: `0 4px 0 ${C.accentDark}` },
  buyText: { fontFamily: FONT.bold, fontSize: 16, color: '#2A1000' },
});

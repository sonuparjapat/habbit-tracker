import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IconBtn, Screen, T } from '../components/ui';
import { UPGRADES, UPGRADE_MAX, VEHICLES, VEHICLE_KEYS, upgradeCost } from '../engine/hill';
import { play, vibrate } from '../sound';
import { buyUpgrade, chooseVehicle, useSave } from '../store';
import { C, FONT } from '../theme';

/** Spend coins on cars and on upgrades. Upgrades apply to whichever car you drive. */
export function GarageScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center' }}>
          <Text style={T.h2}>Garage</Text>
          <Text style={styles.coins} accessibilityLabel={`${save.coins} coins`}>
            ● {save.coins} coins
          </Text>
        </View>
        <View style={{ width: 52 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingVertical: 16, gap: 10 }}>
        <Text style={styles.head}>Cars</Text>
        {VEHICLE_KEYS.map((k) => {
          const v = VEHICLES[k];
          const owned = save.owned.includes(k);
          const chosen = save.vehicle === k;
          const can = owned || save.coins >= v.cost;
          return (
            <View key={k} style={[styles.card, chosen && { borderColor: C.accent, borderWidth: 2 }]}>
              <View style={[styles.car, { backgroundColor: v.color }]}>
                <View style={[styles.carTop, { backgroundColor: v.trim }]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{v.name}</Text>
                <Text style={T.body}>{v.blurb}</Text>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={chosen ? `${v.name} is selected` : owned ? `Select ${v.name}` : `Buy ${v.name} for ${v.cost} coins`}
                disabled={!can || chosen}
                onPress={() => {
                  if (chooseVehicle(k)) {
                    play('levelup');
                    vibrate.tap();
                  }
                }}
                style={[styles.buy, { opacity: can && !chosen ? 1 : chosen ? 0.6 : 0.45 }]}>
                <Text style={styles.buyText}>{chosen ? 'Using' : owned ? 'Select' : `● ${v.cost}`}</Text>
              </Pressable>
            </View>
          );
        })}
        <Text style={styles.head}>Upgrades</Text>
        {UPGRADES.map((u) => {
          const level = save.levels[u.key];
          const full = level >= UPGRADE_MAX;
          const cost = full ? 0 : upgradeCost(level);
          const can = !full && save.coins >= cost;
          return (
            <View key={u.key} style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{u.name}</Text>
                <Text style={T.body}>{u.hint}</Text>
                <View style={styles.pips}>
                  {Array.from({ length: UPGRADE_MAX }, (_, i) => (
                    <View key={i} style={[styles.pip, { backgroundColor: i < level ? C.accent : 'rgba(255,255,255,0.14)' }]} />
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
                style={[styles.buy, { opacity: can ? 1 : 0.45 }]}>
                <Text style={styles.buyText}>{full ? 'MAX' : `● ${cost}`}</Text>
              </Pressable>
            </View>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  coins: { fontFamily: FONT.semi, fontSize: 15, color: C.gold },
  head: { fontFamily: FONT.bold, fontSize: 16, color: C.soft, letterSpacing: 1, textTransform: 'uppercase', marginTop: 6 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 20, padding: 14, borderWidth: 1, borderColor: C.cardLight },
  car: { width: 56, height: 36, borderRadius: 10, justifyContent: 'flex-start', alignItems: 'center' },
  carTop: { width: 28, height: 12, borderRadius: 5, marginTop: -8 },
  name: { fontFamily: FONT.bold, fontSize: 18, color: '#FFFFFF' },
  pips: { flexDirection: 'row', gap: 4, marginTop: 8 },
  pip: { width: 18, height: 8, borderRadius: 4 },
  buy: { backgroundColor: C.accent, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 14, minWidth: 84, alignItems: 'center', boxShadow: `0 4px 0 ${C.accentDark}` },
  buyText: { fontFamily: FONT.bold, fontSize: 16, color: '#2A1000' },
});

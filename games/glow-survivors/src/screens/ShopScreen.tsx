import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IconBtn, Screen, T } from '../components/ui';
import { META_MAX, META_NAMES, metaCost, type Meta } from '../engine/glow';
import { play, vibrate } from '../sound';
import { buyMeta, useSave } from '../store';
import { C, FONT } from '../theme';

/** Spend coins on permanent upgrades. They apply to every run. */
export function ShopScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center' }}>
          <Text style={T.h2}>Upgrades</Text>
          <Text style={styles.coins} accessibilityLabel={`${save.coins} coins`}>
            ● {save.coins} coins
          </Text>
        </View>
        <View style={{ width: 52 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingVertical: 16, gap: 10 }}>
        <Text style={[T.body, { textAlign: 'center' }]}>Earn coins in every run, win or lose. Upgrades stay forever.</Text>
        {(Object.keys(META_MAX) as (keyof Meta)[]).map((k) => {
          const level = save.meta[k];
          const max = META_MAX[k];
          const full = level >= max;
          const cost = full ? 0 : metaCost(k, level);
          const can = !full && save.coins >= cost;
          return (
            <View key={k} style={styles.card}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{META_NAMES[k].name}</Text>
                <Text style={T.body}>{META_NAMES[k].blurb}</Text>
                <View style={styles.pips}>
                  {Array.from({ length: max }, (_, i) => (
                    <View key={i} style={[styles.pip, { backgroundColor: i < level ? C.accent : 'rgba(255,255,255,0.14)' }]} />
                  ))}
                </View>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={full ? `${META_NAMES[k].name} is maxed` : `Buy ${META_NAMES[k].name} for ${cost} coins`}
                disabled={!can}
                onPress={() => {
                  if (buyMeta(k)) {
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
  card: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: C.cardLight },
  name: { fontFamily: FONT.bold, fontSize: 18, color: '#FFFFFF' },
  pips: { flexDirection: 'row', gap: 5, marginTop: 8 },
  pip: { width: 22, height: 8, borderRadius: 4 },
  buy: { backgroundColor: C.accent, borderRadius: 16, paddingVertical: 12, paddingHorizontal: 16, minWidth: 84, alignItems: 'center', boxShadow: `0 4px 0 ${C.accentDark}` },
  buyText: { fontFamily: FONT.bold, fontSize: 16, color: '#05221E' },
});

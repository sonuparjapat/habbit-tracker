import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { RelicPic } from '../components/Art';
import { Btn, IconBtn, Screen, T, TurnBtn, useWide } from '../components/ui';
import { RELIC_KEYS, RELICS } from '../engine/lexicon';
import { play } from '../sound';
import { buyPerk, PERKS, useSave, type PerkKey } from '../store';
import { C, FONT } from '../theme';

/** Your relic collection (locked ones say how to unlock them) and the perk shop. */
export function RelicsScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const wide = useWide();
  const perkKeys = Object.keys(PERKS) as PerkKey[];

  const perks = (
    <View>
      <Text style={styles.section}>Perks · you have {save.stars} ★</Text>
      <Text style={[T.body, { fontSize: 13, marginBottom: 8 }]}>Earn stars from missions. Perks last forever (not in the daily run).</Text>
      {perkKeys.map((k) => {
        const p = PERKS[k];
        const lvl = save.perks[k];
        const cost = p.costs[lvl];
        const maxed = cost === undefined;
        return (
          <View key={k} style={styles.row}>
            <Text style={styles.icon}>{p.icon}</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>
                {p.name} {p.costs.length > 1 ? `(${lvl}/${p.costs.length})` : lvl ? '✓' : ''}
              </Text>
              <Text style={styles.text}>{p.text}</Text>
            </View>
            <Btn
              title={maxed ? 'Owned' : `${cost} ★`}
              kind={maxed ? 'light' : 'primary'}
              disabled={maxed || save.stars < (cost ?? 0)}
              onPress={() => {
                if (buyPerk(k)) play('coin');
              }}
              style={{ minHeight: 44, paddingVertical: 8, paddingHorizontal: 14 }}
            />
          </View>
        );
      })}
    </View>
  );

  const relics = (
    <View>
      <Text style={styles.section}>
        Relics · {save.unlocked.length}/{RELIC_KEYS.length} unlocked
      </Text>
      <Text style={[T.body, { fontSize: 13, marginBottom: 8 }]}>Unlocked relics can appear in the shop during a run.</Text>
      {RELIC_KEYS.map((k) => {
        const r = RELICS[k];
        const open = save.unlocked.includes(k);
        return (
          <View key={k} style={[styles.row, !open && { opacity: 0.75 }]}>
            {open ? <RelicPic relic={k} size={46} /> : <Text style={[styles.icon, { width: 46, opacity: 0.35 }]}>🔒</Text>}
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{r.name}</Text>
              <Text style={styles.text}>{open ? r.text : `To unlock: ${r.unlock}`}</Text>
            </View>
            {open ? <Text style={styles.price}>💰 {r.price}</Text> : null}
          </View>
        );
      })}
    </View>
  );

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <Text style={[T.h2, { flex: 1, textAlign: 'center' }]}>Relics & perks</Text>
        <TurnBtn />
      </View>
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
        {wide ? (
          <View style={{ flexDirection: 'row', gap: 16 }}>
            <View style={{ flex: 1 }}>{perks}</View>
            <View style={{ flex: 1.2 }}>{relics}</View>
          </View>
        ) : (
          <>
            {perks}
            <View style={{ height: 18 }} />
            {relics}
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  section: { fontFamily: FONT.bold, fontSize: 19, color: C.ink, marginBottom: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.card, borderRadius: 16, padding: 12, marginBottom: 8, boxShadow: '0 2px 0 rgba(60,40,90,0.1)' },
  icon: { fontSize: 28, width: 36, textAlign: 'center' },
  name: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  text: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  price: { fontFamily: FONT.semi, fontSize: 14, color: '#B07415' },
});

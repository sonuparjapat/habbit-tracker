import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { IconBtn, Screen, T } from '../components/ui';
import { STAGES, STAGE_KEYS, isStageOpen, type StageKey } from '../engine/hill';
import { play, vibrate } from '../sound';
import { useSave } from '../store';
import { C, FONT } from '../theme';

const FLAVOUR: Record<StageKey, string> = {
  hills: 'Gentle slopes to learn on',
  desert: 'Big dunes and bumpy sand',
  snow: 'Icy and slippery: grip matters',
  moon: 'Low gravity: huge jumps',
};

/** Choose where to drive. Each place opens when you reach a distance in the one before. */
export function StagesScreen({ onBack, onPlay }: { onBack: () => void; onPlay: (stage: StageKey) => void }) {
  const save = useSave();
  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <Text style={T.h2}>Where to?</Text>
        <View style={{ width: 52 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingVertical: 16, gap: 12 }}>
        {STAGE_KEYS.map((k, i) => {
          const st = STAGES[k];
          const open = isStageOpen(k, save.best);
          const prev = i > 0 ? STAGES[STAGE_KEYS[i - 1]].name : '';
          const best = save.best[k] ?? 0;
          return (
            <Pressable
              key={k}
              disabled={!open}
              accessibilityRole="button"
              accessibilityLabel={`${st.name}${open ? `, best ${best} metres` : `, locked: reach ${st.unlockAt} metres in ${prev}`}`}
              onPress={() => {
                play('tap');
                vibrate.tap();
                onPlay(k);
              }}
              style={[styles.card, !open && styles.locked]}>
              <View style={[styles.swatch, { backgroundColor: st.sky1 }]}>
                <View style={[styles.hillBit, { backgroundColor: st.top }]} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[styles.name, !open && { color: '#7C8BB8' }]}>{st.name}</Text>
                <Text style={[styles.meta, !open && { color: '#7C8BB8' }]}>{open ? FLAVOUR[k] : `Reach ${st.unlockAt} m in ${prev} to open`}</Text>
                {open ? (
                  <Text style={styles.best}>
                    Best {best} m · coins ×{st.mul}
                  </Text>
                ) : null}
              </View>
              <Text style={styles.arrow}>{open ? '›' : '🔒'}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card, borderRadius: 22, padding: 14, borderWidth: 1, borderColor: C.cardLight },
  locked: { backgroundColor: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.08)' },
  swatch: { width: 64, height: 64, borderRadius: 16, overflow: 'hidden', justifyContent: 'flex-end' },
  hillBit: { height: 22, borderTopLeftRadius: 30, borderTopRightRadius: 12 },
  name: { fontFamily: FONT.bold, fontSize: 19, color: '#FFFFFF' },
  meta: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  best: { fontFamily: FONT.semi, fontSize: 13, color: C.gold, marginTop: 2 },
  arrow: { fontFamily: FONT.bold, fontSize: 26, color: '#FFFFFF' },
});

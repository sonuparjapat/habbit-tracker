import { LinearGradient } from 'expo-linear-gradient';
import { Image, Pressable, ScrollView, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { IconBtn, Screen, T } from '../components/ui';
import { COMMON, EVENTS, EVENT_COLOR, type EventKey } from '../engine/events';
import { STAGES, STAGE_KEYS, isStageOpen, type StageKey } from '../engine/hill';
import { play, vibrate } from '../sound';
import { useSave } from '../store';
import { C, FONT } from '../theme';

// Views of the places, made by scripts/make-art.mjs with the game's own drawing code
const POSTCARD: Record<StageKey, ImageSourcePropType> = {
  hills: require('../../assets/places/hills.webp'),
  jungle: require('../../assets/places/jungle.webp'),
  desert: require('../../assets/places/desert.webp'),
  snow: require('../../assets/places/snow.webp'),
  mars: require('../../assets/places/mars.webp'),
  volcano: require('../../assets/places/volcano.webp'),
  moon: require('../../assets/places/moon.webp'),
  comet: require('../../assets/places/comet.webp'),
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
      <ScrollView contentContainerStyle={styles.grid}>
        {/* the road events collection: met ones in colour, the rest a mystery */}
        <View style={styles.events} accessible accessibilityLabel={`Road events found: ${ALL_EVENTS.filter((e) => save.seenEv.includes(e)).length} of ${ALL_EVENTS.length}`}>
          <Text style={styles.evTitle}>
            Road events {ALL_EVENTS.filter((e) => save.seenEv.includes(e)).length}/{ALL_EVENTS.length}
          </Text>
          <View style={styles.evRow}>
            {ALL_EVENTS.map((e) => {
              const met = save.seenEv.includes(e);
              return (
                <View key={e} style={[styles.ev, met && { borderColor: EVENT_COLOR[e], backgroundColor: 'rgba(255,255,255,0.12)' }]}>
                  <Text style={met ? styles.evIcon : styles.evQ}>{met ? EVENTS[e].icon : '?'}</Text>
                </View>
              );
            })}
          </View>
          {save.races > 0 ? <Text style={styles.evWins}>👑 {save.races} won</Text> : null}
        </View>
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
              style={({ pressed }) => [styles.card, !open && styles.locked, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
              <Image source={POSTCARD[k]} fadeDuration={0} resizeMode="cover" style={styles.photo} />
              <LinearGradient colors={['transparent', 'rgba(8,12,35,0.85)']} style={styles.scrim} />
              <View style={styles.mul}>
                <Text style={styles.mulText}>coins ×{st.mul}</Text>
              </View>
              <View style={styles.info}>
                <Text style={styles.name}>{st.name}</Text>
                {open ? (
                  <Text style={styles.best}>{best > 0 ? `🏁 Best ${best} m` : st.blurb}</Text>
                ) : (
                  <View style={{ gap: 3 }}>
                    <Text style={styles.meta}>
                      Reach {st.unlockAt} m in {prev}
                    </Text>
                    <View style={styles.track}>
                      <View style={[styles.fill, { width: `${Math.max(4, Math.min(100, ((save.best[STAGE_KEYS[i - 1]] ?? 0) / st.unlockAt) * 100))}%` }]} />
                    </View>
                  </View>
                )}
              </View>
              {!open ? (
                <View style={styles.lock}>
                  <Text style={{ fontSize: 20 }}>🔒</Text>
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>
    </Screen>
  );
}

const ALL_EVENTS: EventKey[] = [...COMMON, 'rival'];

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  grid: { paddingVertical: 12, gap: 12, flexDirection: 'row', flexWrap: 'wrap' },
  events: { flexBasis: '100%', flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10, backgroundColor: 'rgba(8,12,35,0.45)', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
  evTitle: { fontFamily: FONT.bold, fontSize: 15, color: '#FFFFFF' },
  evRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  ev: { width: 34, height: 34, borderRadius: 11, borderWidth: 2, borderColor: 'rgba(255,255,255,0.18)', alignItems: 'center', justifyContent: 'center' },
  evIcon: { fontSize: 17 },
  evQ: { fontFamily: FONT.bold, fontSize: 16, color: C.soft },
  evWins: { fontFamily: FONT.semi, fontSize: 13, color: C.gold },
  card: { flexGrow: 1, flexBasis: 260, height: 132, borderRadius: 22, overflow: 'hidden', borderWidth: 2, borderColor: 'rgba(255,255,255,0.22)', boxShadow: '0 6px 14px rgba(0,0,0,0.35)' },
  locked: { opacity: 0.75, borderColor: 'rgba(255,255,255,0.08)' },
  photo: { position: 'absolute', left: 0, top: 0, width: '100%', height: '100%' },
  scrim: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 70 },
  info: { position: 'absolute', left: 14, right: 14, bottom: 10 },
  name: { fontFamily: FONT.bold, fontSize: 20, color: '#FFFFFF', textShadowColor: 'rgba(0,0,0,0.5)', textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 3 },
  meta: { fontFamily: FONT.semi, fontSize: 12, color: '#DDE4FF' },
  best: { fontFamily: FONT.semi, fontSize: 13, color: C.gold },
  mul: { position: 'absolute', left: 10, top: 10, backgroundColor: 'rgba(8,12,35,0.6)', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 3 },
  mulText: { fontFamily: FONT.bold, fontSize: 12, color: C.gold },
  track: { height: 6, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.2)', overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: C.gold },
  lock: { position: 'absolute', right: 10, top: 10, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(8,12,35,0.7)', alignItems: 'center', justifyContent: 'center' },
});

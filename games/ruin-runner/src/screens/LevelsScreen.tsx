import { LinearGradient } from 'expo-linear-gradient';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { IconBtn, Screen, T } from '../components/ui';
import { isBoss, LEVELS, PER_WORLD, placeOf, timeOf, TWISTS, WORLDS } from '../engine/run';
import { NEWS } from '../news';
import { play, vibrate } from '../sound';
import { doneCount, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onBack: () => void; onPlay: (num: number) => void };

const CELL_H = 58;
const HEAD_H = 46;
const ICON = ['🌴', '🚃', '🏜️', '❄️', '🌋', '☁️', '🌊', '🌃'];
const TIME = ['', ' · dusk', ' · night'];

/** All 600 levels in 60 worlds of 10: eight places, by day, at dusk and at night, each ending with a giant. */
export function LevelsScreen({ onBack, onPlay }: Props) {
  const save = useSave();
  const { width } = useWindowDimensions();
  const perRow = width >= 700 ? 10 : 5;
  const rows = Math.ceil(PER_WORLD / perRow);
  const worldH = HEAD_H + rows * CELL_H + 10;
  const worlds = Array.from({ length: LEVELS / PER_WORLD }, (_, i) => i);
  const current = Math.floor((save.unlocked - 1) / PER_WORLD);

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={T.h2}>Levels</Text>
          <Text style={styles.sub}>
            {doneCount(save)} of {LEVELS} levels finished
          </Text>
        </View>
        <View style={{ width: 50 }} />
      </View>
      <FlatList
        data={worlds}
        keyExtractor={(i) => String(i)}
        initialScrollIndex={Math.max(0, current)}
        getItemLayout={(_, index) => ({ length: worldH, offset: worldH * index, index })}
        contentContainerStyle={{ paddingVertical: 8 }}
        renderItem={({ item: w }) => {
          const first = w * PER_WORLD + 1;
          const open = first <= save.unlocked;
          let got = 0;
          for (let n = first; n < first + PER_WORLD; n++) got += save.stars[String(n)] ?? 0;
          return (
            <View style={{ height: worldH }}>
              <View style={[styles.head, { height: HEAD_H }]}>
                <Text style={styles.headTitle}>
                  {ICON[placeOf(w)]} {w + 1}. {WORLDS[w]}
                  <Text style={styles.sub}>{TIME[timeOf(w)]}</Text>
                </Text>
                <Text style={styles.sub}>{open ? `Levels ${first}–${first + PER_WORLD - 1} · ★ ${got}/${PER_WORLD * 3}` : `Finish level ${first - 1} to open`}</Text>
              </View>
              {Array.from({ length: rows }, (_, r) => (
                <View key={r} style={styles.row}>
                  {Array.from({ length: perRow }, (__, k) => {
                    const n = first + r * perRow + k;
                    if (n >= first + PER_WORLD) return <View key={n} style={{ flex: 1 }} />;
                    const locked = n > save.unlocked;
                    const now = n === save.unlocked;
                    const stars = save.stars[String(n)] ?? 0;
                    const hard = isBoss(n);
                    // what is new here shows on the map, even before the level opens
                    const badge = hard ? '🗿' : NEWS[TWISTS.find((t) => t.n === n)?.t ?? 'boss'].icon;
                    const fresh = hard || TWISTS.some((t) => t.n === n);
                    return (
                      <Pressable
                        key={n}
                        disabled={locked}
                        accessibilityRole="button"
                        accessibilityLabel={`Level ${n}${hard ? ', boss' : ''}${locked ? ', locked' : `, ${stars} stars`}`}
                        onPress={() => {
                          play('tap');
                          vibrate.tap();
                          onPlay(n);
                        }}
                        style={({ pressed }) => [styles.cell, locked ? styles.locked : now ? styles.current : stars === 3 ? styles.perfect : null, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
                        {locked ? null : (
                          <LinearGradient
                            colors={now ? [C.accentLight, C.accent, C.accentDark] : stars === 3 ? ['#FFE08A', '#E8A21C'] : stars > 0 ? ['#2A8074', '#12504A'] : ['#1B5553', '#0F3A3C']}
                            style={StyleSheet.absoluteFill}
                          />
                        )}
                        {fresh ? <Text style={styles.badge}>{badge}</Text> : null}
                        <Text style={[styles.num, { color: locked ? 'rgba(255,255,255,0.35)' : stars === 3 && !now ? '#3A2400' : '#FFFFFF' }]}>{locked ? '🔒' : n}</Text>
                        <Text style={[styles.cellStars, { color: now ? '#FFFFFF' : stars === 3 ? '#3A2400' : C.gold }]}>
                          {locked ? ' ' : now ? 'PLAY' : stars ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : ' '}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>
          );
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  sub: { fontFamily: FONT.body, fontSize: 13, color: C.soft },
  head: { justifyContent: 'center' },
  headTitle: { fontFamily: FONT.bold, fontSize: 17, color: C.ink },
  row: { flexDirection: 'row', gap: 6, height: CELL_H, paddingBottom: 6 },
  cell: { flex: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 rgba(0,0,0,0.35)', overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
  current: { boxShadow: '0 4px 0 #6A3004, 0 0 0 3px rgba(240,138,29,0.4)', borderColor: '#FFD48A' },
  perfect: { borderColor: '#FFF3B0' },
  badge: { position: 'absolute', top: 2, right: 4, fontSize: 12 },
  locked: { backgroundColor: 'rgba(255,255,255,0.06)', boxShadow: 'none' },
  num: { fontFamily: FONT.bold, fontSize: 18 },
  cellStars: { fontSize: 10, letterSpacing: 1, fontFamily: FONT.bold },
});

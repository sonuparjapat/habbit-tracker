import { LinearGradient } from 'expo-linear-gradient';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { IconBtn, Screen, T } from '../components/ui';
import { isHard, LEVELS, PER_WORLD, placeOf, timeOf, WORLDS } from '../engine/run';
import { play, vibrate } from '../sound';
import { doneCount, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onBack: () => void; onPlay: (num: number) => void };

const CELL_H = 58;
const HEAD_H = 46;
const ICON = ['🏙️', '🌳', '🏟️', '🌲', '🏜️', '🏔️', '🏖️', '🌃'];
const TIME = ['', ' · dusk', ' · night'];

/** All 600 tracks in 24 worlds of 25: eight places, each by day, at dusk and at night. */
export function LevelsScreen({ onBack, onPlay }: Props) {
  const save = useSave();
  const { width } = useWindowDimensions();
  const perRow = width >= 700 ? 13 : 9;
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
            {doneCount(save)} of {LEVELS} tracks finished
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
                    const hard = isHard(n);
                    return (
                      <Pressable
                        key={n}
                        disabled={locked}
                        accessibilityRole="button"
                        accessibilityLabel={`Level ${n}${hard ? ', hard' : ''}${locked ? ', locked' : `, ${stars} stars`}`}
                        onPress={() => {
                          play('tap');
                          vibrate.tap();
                          onPlay(n);
                        }}
                        style={({ pressed }) => [styles.cell, locked ? styles.locked : now ? styles.current : stars === 3 ? styles.perfect : null, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
                        {locked ? null : (
                          <LinearGradient
                            colors={now ? [C.accentLight, C.accent, C.accentDark] : stars === 3 ? ['#FFE08A', '#E8A21C'] : stars > 0 ? ['#3550A8', '#22357F'] : ['#2A3C80', '#1A2A66']}
                            style={StyleSheet.absoluteFill}
                          />
                        )}
                        {hard && !locked ? (
                          <View style={[styles.tagPill, now && { backgroundColor: '#FFFFFF' }]}>
                            <Text style={[styles.tag, now && { color: C.accentDark }]}>HARD</Text>
                          </View>
                        ) : null}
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
  current: { boxShadow: '0 4px 0 #6E1E0C, 0 0 0 3px rgba(255,90,60,0.35)', borderColor: '#FFB08A' },
  perfect: { borderColor: '#FFF3B0' },
  fillAll: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  tagPill: { position: 'absolute', top: 2, right: 2, backgroundColor: 'rgba(255,79,123,0.25)', borderRadius: 6, paddingHorizontal: 3 },
  locked: { backgroundColor: 'rgba(255,255,255,0.06)', boxShadow: 'none' },
  num: { fontFamily: FONT.bold, fontSize: 18 },
  cellStars: { fontSize: 10, letterSpacing: 1, fontFamily: FONT.bold },
  tag: { fontSize: 7.5, fontFamily: FONT.bold, color: '#FF8FAA' },
});

import { LinearGradient } from 'expo-linear-gradient';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Place } from '../components/Face';
import { IconBtn, Screen, T, TurnBtn, useWide } from '../components/ui';
import { CASES, PER_PAGE, settingOf, shapeOf, TWIST_ICON, twistsOf } from '../engine/alibi';
import { play, vibrate } from '../sound';
import { solvedCount, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onBack: () => void; onPlay: (num: number) => void };

const CELL_H = 64;
const HEAD_H = 92;

/** The case files: 600 cases in chapters of 20, each chapter at a new place. */
export function CasesScreen({ onBack, onPlay }: Props) {
  const save = useSave();
  const wide = useWide();
  const perRow = wide ? 10 : 5;
  const rowsPer = PER_PAGE / perRow;
  const chapterH = HEAD_H + rowsPer * CELL_H + 12;
  const chapters = Array.from({ length: CASES / PER_PAGE }, (_, i) => i);
  const current = Math.floor((save.unlocked - 1) / PER_PAGE);

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={T.h2}>Case files</Text>
          <Text style={styles.sub}>
            {solvedCount(save)} of {CASES} solved
          </Text>
        </View>
        <TurnBtn />
      </View>
      <FlatList
        data={chapters}
        keyExtractor={(i) => String(i)}
        initialScrollIndex={Math.max(0, current)}
        getItemLayout={(_, index) => ({ length: chapterH, offset: chapterH * index, index })}
        contentContainerStyle={{ paddingVertical: 10 }}
        renderItem={({ item: ch }) => {
          const first = ch * PER_PAGE + 1;
          const s = settingOf(first);
          const open = first <= save.unlocked;
          return (
            <View style={{ height: chapterH }}>
              <View style={[styles.head, { height: HEAD_H - 10 }]}>
                <Place setting={s.key} height={HEAD_H - 10} dim={!open} />
                <View style={styles.headLabel}>
                  <Text style={styles.headTitle}>
                    Chapter {ch + 1}: {s.title}
                  </Text>
                  <Text style={styles.sub}>{open ? `Cases ${first}–${first + PER_PAGE - 1}` : `Solve case ${first - 1} to open`}</Text>
                </View>
              </View>
              {Array.from({ length: rowsPer }, (_, r) => (
                <View key={r} style={styles.row}>
                  {Array.from({ length: perRow }, (__, k) => {
                    const n = first + r * perRow + k;
                    const locked = n > save.unlocked;
                    const now = n === save.unlocked;
                    const stars = save.stars[String(n)] ?? 0;
                    const hard = shapeOf(n).mode === 'hard';
                    const tw = twistsOf(n);
                    const badge = tw.length ? TWIST_ICON[tw[0]] : '';
                    return (
                      <Pressable
                        key={n}
                        disabled={locked}
                        accessibilityRole="button"
                        accessibilityLabel={`Case ${n}${hard ? ', hard' : ''}${tw.includes('boss') ? ', boss case' : ''}${locked ? ', locked' : `, ${stars} stars`}`}
                        onPress={() => {
                          play('page');
                          vibrate.tap();
                          onPlay(n);
                        }}
                        style={({ pressed }) => [styles.cell, locked ? styles.locked : now ? styles.current : stars === 3 ? styles.perfect : null, { transform: [{ scale: pressed ? 0.94 : 1 }] }]}>
                        {now ? <LinearGradient colors={['#D9585C', C.accent, C.accentDark]} style={styles.fillAll} /> : !locked && stars > 0 ? <LinearGradient colors={stars === 3 ? ['#FFF3D1', '#F6DFA4'] : ['#FFFFFF', '#F3ECE0']} style={styles.fillAll} /> : null}
                        {hard && !locked ? (
                          <View style={[styles.tagPill, now && { backgroundColor: '#FFFFFF' }]}>
                            <Text style={styles.tag}>HARD</Text>
                          </View>
                        ) : null}
                        {badge ? <Text style={[styles.badge, locked && { opacity: 0.55 }]}>{badge}</Text> : null}
                        <Text style={[styles.num, { color: locked ? '#B9AFA1' : now ? '#FFFFFF' : C.ink }]}>{locked ? '🔒' : n}</Text>
                        <Text style={[styles.cellStars, { color: now ? '#FFFFFF' : C.gold }]}>{locked ? ' ' : now ? 'PLAY' : stars ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : ' '}</Text>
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
  head: { marginBottom: 10, borderRadius: 16, overflow: 'hidden', alignItems: 'flex-start', padding: 8 },
  headLabel: { backgroundColor: 'rgba(255,253,246,0.92)', borderRadius: 10, paddingHorizontal: 10, paddingVertical: 3 },
  headTitle: { fontFamily: FONT.bold, fontSize: 16, color: C.ink },
  row: { flexDirection: 'row', gap: 8, height: CELL_H, paddingBottom: 8 },
  cell: { flex: 1, borderRadius: 14, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 rgba(60,50,40,0.14)', overflow: 'hidden' },
  current: { backgroundColor: C.accent, boxShadow: '0 4px 0 #5A161A, 0 0 0 3px rgba(181,54,58,0.25)' },
  perfect: { boxShadow: '0 3px 0 #C9A04A' },
  fillAll: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
  tagPill: { position: 'absolute', top: 3, right: 3, backgroundColor: 'rgba(181,54,58,0.12)', borderRadius: 6, paddingHorizontal: 3 },
  locked: { backgroundColor: 'rgba(255,255,255,0.45)', boxShadow: 'none' },
  num: { fontFamily: FONT.bold, fontSize: 19 },
  cellStars: { fontSize: 11, letterSpacing: 1, fontFamily: FONT.bold },
  badge: { position: 'absolute', top: 2, right: 3, fontSize: 11 },
  tag: { fontSize: 8, fontFamily: FONT.bold, color: C.accent },
});

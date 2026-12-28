import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { IconBtn, Screen, T, TurnBtn, useWide } from '../components/ui';
import { extrasOf, isBoss, isHard, isTimed, LEVELS, PER_PAGE } from '../engine/park';
import { play, vibrate } from '../sound';
import { doneCount, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onBack: () => void; onPlay: (num: number) => void };

const CELL_H = 64;
const HEAD_H = 50;

/** 30 places around town, one for each chapter of 20 levels. */
export const CHAPTERS = [
  'Driving School', 'Corner Shop', 'Bakery Lane', 'Town Library', 'Park Gates', 'Supermarket', 'Cinema', 'Train Station', 'Hospital', 'Stadium',
  'Old Town', 'Harbour', 'Market Square', 'Museum', 'Ferry Port', 'Hotel', 'City Hall', 'Shopping Mall', 'Zoo', 'University',
  'Airport', 'Concert Hall', 'Beach Front', 'Ski Lodge', 'Theme Park', 'Business Park', 'Dockyard', 'Sky Tower', 'Grand Hotel', 'Champions Garage',
];

/** All 600 levels in chapters of 20, each chapter a place in town. */
export function LevelsScreen({ onBack, onPlay }: Props) {
  const save = useSave();
  const wide = useWide();
  const perRow = wide ? 10 : 5;
  const rowsPer = PER_PAGE / perRow;
  const chapterH = HEAD_H + rowsPer * CELL_H + 12;
  const chapters = Array.from({ length: LEVELS / PER_PAGE }, (_, i) => i);
  const current = Math.floor((save.unlocked - 1) / PER_PAGE);

  return (
    <Screen>
      <View style={styles.top}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <Text style={T.h2}>Levels</Text>
          <Text style={styles.sub}>
            {doneCount(save)} of {LEVELS} levels parked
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
          const open = first <= save.unlocked;
          return (
            <View style={{ height: chapterH }}>
              <View style={[styles.head, { height: HEAD_H }]}>
                <Text style={styles.headTitle}>
                  {ch + 1}. {CHAPTERS[ch]}
                </Text>
                <Text style={styles.sub}>{open ? `Levels ${first}–${first + PER_PAGE - 1}` : `Finish level ${first - 1} to open`}</Text>
              </View>
              {Array.from({ length: rowsPer }, (_, r) => (
                <View key={r} style={styles.row}>
                  {Array.from({ length: perRow }, (__, k) => {
                    const n = first + r * perRow + k;
                    const locked = n > save.unlocked;
                    const now = n === save.unlocked;
                    const stars = save.stars[String(n)] ?? 0;
                    const hard = isHard(n);
                    const timed = isTimed(n);
                    // the level's twist as a small icon (on locked tiles too, as a teaser)
                    const ex = extrasOf(n);
                    const icon = isBoss(n) ? '🚨' : ex.night ? '🌙' : ex.mirror ? '🪞' : ex.careful ? '🥚' : ex.coins ? '⭐' : '';
                                        return (
                      <Pressable
                        key={n}
                        disabled={locked}
                        accessibilityRole="button"
                        accessibilityLabel={`Level ${n}${hard ? ', hard' : ''}${timed ? ', timed' : ''}${locked ? ', locked' : `, ${stars} stars`}`}
                        onPress={() => {
                          play('tap');
                          vibrate.tap();
                          onPlay(n);
                        }}
                        style={[styles.cell, locked ? styles.locked : now ? styles.current : null]}>
                        {hard ? <Text style={[styles.tag, { color: now ? '#FFFFFF' : C.bad }]}>HARD</Text> : timed ? <Text style={styles.tagIcon}>⏱</Text> : null}
                        {icon ? (
                          <Text style={styles.icon} allowFontScaling={false}>
                            {icon}
                          </Text>
                        ) : null}
                        <Text style={[styles.num, { color: locked ? '#9AA6B2' : now ? '#FFFFFF' : C.ink }]}>{locked ? '🔒' : n}</Text>
                        <Text style={[styles.cellStars, { color: now ? '#DCEBFF' : C.gold }]}>{locked ? ' ' : '★'.repeat(stars) || ' '}</Text>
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
  headTitle: { fontFamily: FONT.bold, fontSize: 18, color: C.ink },
  row: { flexDirection: 'row', gap: 8, height: CELL_H, paddingBottom: 8 },
  cell: { flex: 1, borderRadius: 14, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 rgba(60,50,40,0.14)' },
  current: { backgroundColor: C.accent, boxShadow: `0 4px 0 ${C.accentDark}` },
  locked: { backgroundColor: 'rgba(255,255,255,0.45)', boxShadow: 'none' },
  num: { fontFamily: FONT.bold, fontSize: 19 },
  cellStars: { fontSize: 11, letterSpacing: 1 },
  tag: { position: 'absolute', top: 3, right: 6, fontSize: 8, fontFamily: FONT.bold },
  tagIcon: { position: 'absolute', top: 2, right: 5, fontSize: 10 },
  icon: { position: 'absolute', top: 2, left: 5, fontSize: 10 },
});

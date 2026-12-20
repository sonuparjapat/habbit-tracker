import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { IconBtn, Screen, T, TurnBtn, useWide } from '../components/ui';
import { isHard, LEVELS, PER_PAGE } from '../engine/maze';
import { play, vibrate } from '../sound';
import { doneCount, useSave } from '../store';
import { C, FONT } from '../theme';

type Props = { onBack: () => void; onPlay: (num: number) => void };

const CELL_H = 64;
const HEAD_H = 50;

/** 30 woodland places, one for each chapter of 20 mazes. */
export const CHAPTERS = [
  'Birch Grove', 'Mossy Path', 'Fern Hollow', 'Acorn Hill', 'Pine Ridge', 'Willow Brook', 'Maple Glade', 'Cedar Steps', 'Bramble Lane', 'Oak Crossing',
  'Foxglove Dell', 'Hazel Thicket', 'Owl’s Rest', 'Mushroom Ring', 'Beaver Dam', 'Larch Slope', 'Badger Burrow', 'Juniper Pass', 'Hollow Log', 'Rowan Falls',
  'Elder Wood', 'Misty Pond', 'Woodpecker Wall', 'Ivy Ruins', 'Thornwood', 'Deer Meadow', 'Old Mill', 'Lantern Bridge', 'Moonlit Clearing', 'Heartwood',
];

/** All 600 mazes in chapters of 20, each chapter a place in the woods. */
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
            {doneCount(save)} of {LEVELS} mazes rolled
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
                        style={[styles.cell, locked ? styles.locked : now ? styles.current : null]}>
                        {hard ? <Text style={[styles.tag, { color: now ? '#FFFFFF' : C.accent }]}>HARD</Text> : null}
                        <Text style={[styles.num, { color: locked ? '#B2A796' : now ? '#FFFFFF' : C.ink }]}>{locked ? '🔒' : n}</Text>
                        <Text style={[styles.cellStars, { color: now ? '#FBE3E8' : C.gold }]}>{locked ? ' ' : '★'.repeat(stars) || ' '}</Text>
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
});

import { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { inRoom, type Case, type GridKey, type Marks } from '../engine/alibi';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useSave } from '../store';
import { C, DESKS, FONT, PENS } from '../theme';
import { Face, Place } from './Face';

export type Cell = { g: Exclude<GridKey, 'c'>; a: number; b: number };

/**
 * The logic grid, in the classic L shape:
 *
 *              rooms…   items…
 *   suspects   [ sr ]   [ st ]
 *   items      [ rt ]
 *
 * (the lower block is rooms across and items down, so it lines up with the room columns above it)
 */
export const Grid = memo(function Grid({ c, marks, hint, size, onTap, desk, pen }: { c: Case; marks: Marks; hint: Cell | null; size: number; onTap: (cell: Cell) => void; desk?: number; pen?: number }) {
  const save = useSave();
  // the chosen desk paper and pen (the office screen passes its own to preview them)
  const d = DESKS[desk ?? save.desk] ?? DESKS[0];
  const ink = PENS[pen ?? save.pen] ?? PENS[0];
  const paper = { backgroundColor: d.paper, borderColor: d.line };
  const n = c.n;
  const head = Math.round(size * 1.15);
  const gap = 4;
  const photoW = n * size * 0.92;
  const photoH = Math.min(photoW * 0.72, n * size - 16);

  const cell = (g: Cell['g'], a: number, b: number, label: string) => {
    const v = marks[g][a * n + b];
    const lit = hint && hint.g === g && hint.a === a && hint.b === b;
    return (
      <Pressable
        key={`${g}${a}${b}`}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${v === 1 ? 'yes' : v === -1 ? 'no' : 'not marked'}`}
        hitSlop={1}
        onPress={() => onTap({ g, a, b })}
        style={[styles.cell, { width: size, height: size, borderColor: d.line }, v === 1 && { backgroundColor: `${ink.yes}14` }, lit && styles.lit]}>
        {v === 1 ? (
          <Animated.Text entering={ZoomIn.duration(160)} style={[styles.yes, { color: ink.yes, fontSize: size * (ink.yesMark === '✓' ? 0.62 : 0.5) }]}>
            {ink.yesMark}
          </Animated.Text>
        ) : v === -1 ? (
          <Animated.Text entering={ZoomIn.duration(140)} style={[styles.no, { color: ink.no, fontSize: size * 0.5 }]}>
            {ink.noMark}
          </Animated.Text>
        ) : null}
      </Pressable>
    );
  };

  const iconHead = (icon: string, name: string, key: string) => (
    <View key={key} style={[styles.colHead, { width: size, height: head }]} accessibilityLabel={name}>
      <Text style={{ fontSize: size * 0.6 }}>{icon}</Text>
    </View>
  );

  return (
    <View style={{ alignSelf: 'center' }}>
      {/* a photo of the place, pinned in the empty corner */}
      <View style={[styles.photo, { width: photoW, height: photoH, right: n * size * 0.04 + 2, bottom: (n * size - photoH) / 2 }]} pointerEvents="none" accessible accessibilityLabel={`Photo of ${c.setting.name}`}>
        <View style={{ flex: 1, overflow: 'hidden' }}>
          <Place setting={c.setting.key} height={photoW * 0.5} />
        </View>
        <View style={styles.pin} />
      </View>
      {/* column headings: rooms, then items */}
      <View style={styles.row}>
        <View style={{ width: head, height: head }} />
        <View style={[styles.block, styles.row]}>{c.rooms.map((r, i) => iconHead(r.icon, r.name, `r${i}`))}</View>
        <View style={{ width: gap }} />
        <View style={[styles.block, styles.row]}>{c.items.map((t, i) => iconHead(t.icon, t.name, `t${i}`))}</View>
      </View>
      {/* suspects × rooms and suspects × items */}
      {c.suspects.map((s, si) => (
        <View key={`s${si}`} style={styles.row}>
          <View style={[styles.rowHead, { width: head, height: size }]} accessibilityLabel={s.name}>
            <Face s={s} size={size * 0.96} />
          </View>
          <View style={[styles.block, paper, styles.row, si === 0 && styles.topEdge, si === n - 1 && styles.bottomEdge]}>
            {c.rooms.map((r, ri) => cell('sr', si, ri, `${s.name} ${inRoom(r)}`))}
          </View>
          <View style={{ width: gap }} />
          <View style={[styles.block, paper, styles.row, si === 0 && styles.topEdge, si === n - 1 && styles.bottomEdge]}>
            {c.items.map((t, ti) => cell('st', si, ti, `${s.name} with the ${t.name}`))}
          </View>
        </View>
      ))}
      <View style={{ height: gap }} />
      {/* items × rooms */}
      {c.items.map((t, ti) => (
        <View key={`i${ti}`} style={styles.row}>
          <View style={[styles.rowHead, { width: head, height: size }]} accessibilityLabel={t.name}>
            <Text style={{ fontSize: size * 0.6 }}>{t.icon}</Text>
          </View>
          <View style={[styles.block, paper, styles.row, ti === 0 && styles.topEdge, ti === n - 1 && styles.bottomEdge]}>
            {c.rooms.map((r, ri) => cell('rt', ri, ti, `the ${t.name} ${inRoom(r)}`))}
          </View>
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  photo: { position: 'absolute', backgroundColor: '#FFFFFF', padding: 5, paddingBottom: 9, borderRadius: 3, transform: [{ rotate: '2deg' }], boxShadow: '0 3px 7px rgba(50,35,20,0.35)' },
  pin: { position: 'absolute', top: -5, alignSelf: 'center', width: 11, height: 11, borderRadius: 6, backgroundColor: '#D8404A', boxShadow: 'inset -2px -2px 3px rgba(90,0,10,0.6), inset 1.5px 1.5px 2px rgba(255,220,220,0.9), 1px 4px 3px rgba(40,25,15,0.4)' },
  block: { backgroundColor: C.paper, borderColor: C.line, borderWidth: 1, boxShadow: '0 2px 0 rgba(60,50,40,0.12)' },
  topEdge: { borderTopLeftRadius: 6, borderTopRightRadius: 6 },
  bottomEdge: { borderBottomLeftRadius: 6, borderBottomRightRadius: 6 },
  cell: { borderWidth: 0.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  lit: { borderWidth: 3, borderColor: C.hint, backgroundColor: 'rgba(58,111,216,0.14)' },
  yes: { color: C.yes, fontFamily: FONT.bold, lineHeight: undefined },
  no: { color: C.no, fontFamily: FONT.bold, opacity: 0.85 },
  colHead: { alignItems: 'center', justifyContent: 'flex-end', paddingBottom: 2 },
  rowHead: { alignItems: 'center', justifyContent: 'center' },
});

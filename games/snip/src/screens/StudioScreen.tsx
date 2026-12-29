import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { PaperView, Table } from '../components/PaperView';
import { Btn, IconBtn } from '../components/ui';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { build, foldsOf, onCrease, under, type Fold, type Op, type Shape } from '../engine/paper';
import { play, vibrate } from '../sound';
import { useSave } from '../store';
import { C, FONT } from '../theme';

const N = 6;
const MAX_FOLDS = 4;
const MAX_PUNCHES = 12;
const SHAPES: { s: Shape; icon: string }[] = [
  { s: 'circle', icon: '●' }, { s: 'heart', icon: '♥' }, { s: 'diamond', icon: '◆' }, { s: 'square', icon: '■' }, { s: 'clover', icon: '♣' }, { s: 'arrow', icon: '▲' }, { s: 'drop', icon: '💧' },
];
const ARROWS: { dx: number; dy: number; icon: string; label: string }[] = [
  { dx: 1, dy: 0, icon: '→', label: 'right' }, { dx: -1, dy: 0, icon: '←', label: 'left' }, { dx: 0, dy: 1, icon: '↓', label: 'down' }, { dx: 0, dy: -1, icon: '↑', label: 'up' },
  { dx: 1, dy: 1, icon: '↘', label: 'down right' }, { dx: -1, dy: 1, icon: '↙', label: 'down left' }, { dx: 1, dy: -1, icon: '↗', label: 'up right' }, { dx: -1, dy: -1, icon: '↖', label: 'up left' },
];

/** The studio: fold any way you like, punch what you like, and open it. No rules, no score. */
export function StudioScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width > height;
  const [ops, setOps] = useState<Op[]>([]);
  const [shape, setShape] = useState<Shape>('heart');
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const built = useMemo(() => build(N, ops), [ops]);
  const now = built.states[built.states.length - 1];
  const folds = ops.filter((o) => o.k === 'fold').length, punches = ops.length - folds;

  // for every arrow the fold that moves the paper that way: exactly in half if possible
  const choices = useMemo(() => {
    const all = foldsOf(now.cells, N, true);
    return ARROWS.map((a): Fold | null => {
      const fits = all.filter((f) => Math.sign(-f.s * f.nx) === a.dx && Math.sign(-f.s * f.ny) === a.dy);
      return fits.find((f) => f.half) ?? fits[Math.floor(fits.length / 2)] ?? null;
    });
  }, [now]);

  const change = (next: Op[]) => {
    setOps(next);
    setBusy(true);
  };
  const punch = (x: number, y: number) => {
    if (open || busy || punches >= MAX_PUNCHES || !under(now, x, y).length || onCrease(now, x, y)) return;
    vibrate.soft();
    change([...ops, { k: 'punch', x, y, shape }]);
  };
  const S = Math.floor(wide ? Math.min(height - insets.top - insets.bottom - 84, width * 0.46) : Math.min(width - 36, height * 0.46));
  const full = ops.length;
  const holes = built.holes.length;

  const tools = open ? (
    <View style={{ gap: 12, alignItems: 'stretch' }}>
      <Text style={styles.wow}>{holes ? `${holes} hole${holes === 1 ? '' : 's'} from ${punches} punch${punches === 1 ? '' : 'es'}!` : 'A clean sheet'}</Text>
      <Btn title="Fold it back" kind="light" disabled={busy} onPress={() => { setOpen(false); setBusy(true); }} />
      <Btn title="New paper" disabled={busy} onPress={() => { setOps([]); setOpen(false); }} />
    </View>
  ) : (
    <View style={{ gap: 10 }}>
      <Text style={styles.head}>1. FOLD ({folds}/{MAX_FOLDS})</Text>
      <View style={styles.row}>
        {ARROWS.map((a, i) => {
          const off = busy || !choices[i] || folds >= MAX_FOLDS;
          return (
            <Pressable key={a.label} accessibilityRole="button" accessibilityLabel={`Fold to the ${a.label}`} disabled={off} onPress={() => { vibrate.tap(); change([...ops, { k: 'fold', f: choices[i]! }]); }} style={({ pressed }) => [styles.key, { opacity: off ? 0.35 : 1, transform: [{ scale: pressed ? 0.93 : 1 }] }]}>
              <Text style={styles.keyText}>{a.icon}</Text>
            </Pressable>
          );
        })}
      </View>
      <Text style={styles.head}>2. CHOOSE A SHAPE, THEN TAP THE PAPER</Text>
      <View style={styles.row}>
        {SHAPES.map((x) => (
          <Pressable key={x.s} accessibilityRole="button" accessibilityLabel={`${x.s} punch${shape === x.s ? ', chosen' : ''}`} onPress={() => { play('tap'); setShape(x.s); }} style={[styles.key, shape === x.s && styles.keyOn]}>
            <Text style={styles.keyText}>{x.icon}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn title="↶ Undo" kind="light" disabled={busy || !full} onPress={() => setOps(ops.slice(0, -1))} style={{ flex: 1 }} />
        <Btn title="UNFOLD!" disabled={busy || !full} onPress={() => { setOpen(true); setBusy(true); }} style={{ flex: 1.4 }} />
      </View>
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: C.bgTop }}>
      <Table world={3} width={width} height={height} />
      <View style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 10, paddingLeft: insets.left + 14, paddingRight: insets.right + 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <IconBtn icon="‹" label="Back" onPress={onBack} />
          <View style={{ flex: 1, alignItems: 'center' }}>
            <Text style={styles.title}>Studio</Text>
            <Text style={styles.sub}>Fold, punch, and see what you made</Text>
          </View>
          <View style={{ width: 50 }} />
        </View>
        <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', alignItems: 'center', justifyContent: 'space-evenly', gap: 12 }}>
          <PaperView
            built={built}
            size={S}
            look={{ paper: save.paper, holes: open ? 'all' : 'made', dots: !open }}
            target={open ? 0 : full}
            speed={open ? 2 : 2.4}
            onCell={punch}
            onDone={() => {
              setBusy(false);
              if (open && holes) play('right');
            }}
            onStep={(k, forward) => {
              const o = ops[k];
              if (o) play(o.k === 'punch' ? 'punch' : forward ? 'fold' : 'unfold');
            }}
            label="Your paper"
          />
          <ScrollView style={{ flexGrow: 0, width: wide ? width * 0.4 : '100%' }} showsVerticalScrollIndicator={false}>
            {tools}
          </ScrollView>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  sub: { fontFamily: FONT.semi, fontSize: 13, color: '#FFFFFF' },
  head: { fontFamily: FONT.bold, fontSize: 13, color: '#FFFFFF', letterSpacing: 1 },
  wow: { fontFamily: FONT.bold, fontSize: 22, color: C.gold, textAlign: 'center' },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  key: { flexGrow: 1, flexBasis: 38, maxWidth: 70, height: 46, borderRadius: 14, backgroundColor: C.card, borderWidth: 1, borderColor: C.cardLight, alignItems: 'center', justifyContent: 'center', boxShadow: '0 3px 0 rgba(0,0,0,0.4)' },
  keyOn: { borderColor: C.gold, borderWidth: 3 },
  keyText: { fontFamily: FONT.bold, fontSize: 20, color: '#FFFFFF' },
});

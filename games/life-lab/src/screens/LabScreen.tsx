import { useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Bench, DishView } from '../components/DishView';
import { Btn, IconBtn } from '../components/ui';
import { creaturesIn } from '../engine/creatures';
import { firstDay, grow, type Cell, type Dish } from '../engine/life';
import { play, vibrate } from '../sound';
import { discover, useSave } from '../store';
import { C, FONT } from '../theme';

const SIDE = 11;
const RUN = 40; // days in one go
const DISH: Dish = { w: SIDE, h: SIDE, tiles: new Array(SIDE * SIDE).fill(0), wrap: true };
const none = () => new Array<Cell>(SIDE * SIDE).fill(0);

/** The free lab: put cells anywhere, press Grow and see what happens. New creatures count for the album. */
export function LabScreen({ onBack }: { onBack: () => void }) {
  const save = useSave();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const wide = width > height;
  const [cells, setCells] = useState<Cell[]>(none);
  const [running, setRunning] = useState(false);
  const [day, setDay] = useState(0);
  const [run, setRun] = useState(0); // a new dish view for every run
  const [found, setFound] = useState('');
  const days = useMemo(() => (running ? grow(DISH, cells, RUN) : [firstDay(DISH, cells)]), [running, cells]);
  const alive = days[Math.min(day, days.length - 1)].cells.filter(Boolean).length;

  const change = (next: Cell[]) => {
    setCells(next);
    setRunning(false);
    setDay(0);
    setFound('');
    setRun(run + 1);
  };
  const tap = (i: number) => {
    if (running) return stop();
    play(cells[i] ? 'tap' : 'plant');
    vibrate.tap();
    setCells(cells.map((c, k) => (k === i ? (c ? 0 : 1) : c)));
  };
  const stop = () => change([...days[Math.min(day, days.length - 1)].cells]);
  const onDay = (d: number) => {
    setDay(d);
    play('day');
    const fresh = discover(creaturesIn(days[d].cells, SIDE).map((c) => c.name));
    if (fresh.length) {
      setFound(fresh.join(' and '));
      setTimeout(() => play('creature'), 200);
    }
    if (d === RUN) change([...days[d].cells]);
  };
  const S = Math.floor(wide ? Math.min(height - insets.top - insets.bottom - 70, width * 0.55) : Math.min(width - 16, height - insets.top - insets.bottom - 220, 560));
  const panel = (
    <View style={{ gap: 12, alignSelf: 'stretch', paddingHorizontal: 12, ...(wide ? { flex: 1, maxWidth: 360, justifyContent: 'center' } : {}) }}>
      <Text style={[styles.line, !!found && { color: C.gold }]}>{found ? `🐣 New creature: ${found}!` : running ? `Day ${day} · ${alive} alive` : alive ? 'Tap to add or remove cells' : 'Tap the dish to put cells in it'}</Text>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Btn title="Empty" kind="light" onPress={() => change(none())} style={{ flex: 1, paddingHorizontal: 6 }} />
        <Btn title="Mix" kind="light" onPress={() => change(none().map(() => (Math.random() < 0.3 ? 1 : 0)))} style={{ flex: 1, paddingHorizontal: 6 }} />
        <Btn title={running ? 'Stop' : 'GROW!'} disabled={!alive && !running} onPress={() => { if (running) stop(); else setRunning(true); }} style={{ flex: 1.5, paddingHorizontal: 6 }} />
      </View>
    </View>
  );
  return (
    <View style={{ flex: 1, backgroundColor: C.bgTop }}>
      <Bench world={7} width={width} height={height} />
      <View style={[styles.top, { paddingTop: insets.top + 6, paddingLeft: insets.left + 12, paddingRight: insets.right + 12 }]}>
        <IconBtn icon="‹" label="Back" onPress={onBack} />
        <View style={{ flex: 1, alignItems: 'center' }}>
          <Text style={styles.title}>Free lab</Text>
          <Text style={styles.sub}>{save.creatures.length} of 15 creatures found</Text>
        </View>
        <View style={{ width: 50 }} />
      </View>
      <View style={{ flex: 1, flexDirection: wide ? 'row' : 'column', alignItems: 'center', justifyContent: 'space-evenly', paddingBottom: insets.bottom + 8, paddingLeft: insets.left, paddingRight: insets.right }}>
        <Animated.View entering={ZoomIn.duration(250)}>
          <DishView key={run} dish={DISH} size={S} world={7} skin={save.skin} days={days} at={running ? RUN : 0} speed={save.settings.fast ? 5 : 2.6} onDay={onDay} onSquare={tap} label={`Free dish with ${alive} cells`} />
        </Animated.View>
        {panel}
      </View>
    </View>
  );
}
const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { fontFamily: FONT.bold, fontSize: 24, color: C.ink },
  sub: { fontFamily: FONT.semi, fontSize: 14, color: C.soft },
  line: { fontFamily: FONT.bold, fontSize: 17, color: '#FFFFFF', textAlign: 'center' },
});

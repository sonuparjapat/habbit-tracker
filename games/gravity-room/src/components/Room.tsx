import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { GOAL, SPIKE, WALL, type Room as RoomT } from '../engine/room';
import { C, MARBLES } from '../theme';

export const TURN_MS = 320; // how long a quarter turn takes
export const ROLL_MS_PER_CELL = 65; // marble speed

type Props = {
  room: RoomT;
  turns: number; // total quarter turns so far (keeps the spin direction smooth: never jumps 270°)
  ball: number;
  crates: number[];
  rollCells: number; // how far the marble rolls on this move (for timing)
  outcome: 'ok' | 'win' | 'dead';
  width: number;
  bold: boolean;
  marble: number;
};

/** The room: walls, spikes and the hole turn with it; the marble and crates roll inside. */
export function Room({ room, turns, ball, crates, rollCells, outcome, width, bold, marble }: Props) {
  const { size, cells } = room;
  const cs = width / size; // cell size
  const angle = useSharedValue(turns * 90);

  useEffect(() => {
    angle.value = withTiming(turns * 90, { duration: TURN_MS, easing: Easing.inOut(Easing.cubic) });
  }, [turns, angle]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  const rollMs = Math.max(140, rollCells * ROLL_MS_PER_CELL);

  return (
    <Animated.View style={[{ width, height: width }, spin]}>
      <View style={[styles.frame, { width, height: width, borderWidth: bold ? 4 : 3 }]}>
        {cells.map((c, i) => {
          if (c === 0) return null;
          const left = (i % size) * cs;
          const top = Math.floor(i / size) * cs;
          if (c === WALL)
            return <View key={i} style={[styles.wall, { left, top, width: cs + 0.5, height: cs + 0.5, borderWidth: bold ? 2 : 1 }]} />;
          if (c === SPIKE)
            return (
              <View key={i} style={[styles.cell, { left, top, width: cs, height: cs }]} accessibilityLabel="Spikes">
                <Text style={{ fontSize: cs * 0.82, color: C.spike, fontWeight: '900', lineHeight: cs }}>✷</Text>
              </View>
            );
          if (c === GOAL)
            return (
              <View key={i} style={[styles.cell, { left, top, width: cs, height: cs }]} accessibilityLabel="Hole">
                <View style={[styles.hole, { width: cs * 0.78, height: cs * 0.78, borderRadius: cs, borderWidth: bold ? 4 : 3 }]} />
              </View>
            );
          return null;
        })}
        {crates.map((p, k) => (
          <Crate key={k} cell={p} size={size} cs={cs} delay={TURN_MS} duration={rollMs} bold={bold} />
        ))}
        <Marble cell={ball} size={size} cs={cs} delay={TURN_MS} duration={rollMs} outcome={outcome} marble={marble} />
      </View>
    </Animated.View>
  );
}

/** Slide to a cell after the room has finished turning. */
function useCellPosition(cell: number, size: number, cs: number, delay: number, duration: number) {
  const x = useSharedValue((cell % size) * cs);
  const y = useSharedValue(Math.floor(cell / size) * cs);
  useEffect(() => {
    const cfg = { duration, easing: Easing.in(Easing.quad) }; // speeds up like a real fall
    x.value = withDelay(delay, withTiming((cell % size) * cs, cfg));
    y.value = withDelay(delay, withTiming(Math.floor(cell / size) * cs, cfg));
  }, [cell, size, cs, delay, duration, x, y]);
  return { x, y };
}

function Marble({ cell, size, cs, delay, duration, outcome, marble }: { cell: number; size: number; cs: number; delay: number; duration: number; outcome: Props['outcome']; marble: number }) {
  const { x, y } = useCellPosition(cell, size, cs, delay, duration);
  const scale = useSharedValue(1);
  const flash = useSharedValue(0);
  useEffect(() => {
    if (outcome === 'win') scale.value = withDelay(delay + duration, withTiming(0.15, { duration: 260 })); // drops into the hole
    else if (outcome === 'dead') {
      flash.value = withDelay(delay + duration, withTiming(1, { duration: 120 }));
      scale.value = withDelay(delay + duration, withSequence(withTiming(1.25, { duration: 90 }), withSpring(1)));
    } else {
      scale.value = 1;
      flash.value = 0;
    }
  }, [outcome, delay, duration, scale, flash]);
  const look = MARBLES[marble % MARBLES.length];
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: scale.value }],
  }));
  const red = useAnimatedStyle(() => ({ opacity: flash.value }));
  const d = cs * 0.84;
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: cs, height: cs, alignItems: 'center', justifyContent: 'center' }, style]} accessibilityLabel="Marble">
      <View style={{ width: d, height: d, borderRadius: d, backgroundColor: look.body, overflow: 'hidden', borderWidth: 1.5, borderColor: 'rgba(0,0,0,0.18)' }}>
        <View style={{ position: 'absolute', width: d * 0.9, height: d * 0.32, borderRadius: d, backgroundColor: look.swirl, opacity: 0.85, top: d * 0.34, left: -d * 0.12, transform: [{ rotate: '-28deg' }] }} />
        <View style={{ position: 'absolute', width: d * 0.26, height: d * 0.26, borderRadius: d, backgroundColor: 'rgba(255,255,255,0.9)', top: d * 0.14, left: d * 0.18 }} />
        <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: C.spike }, red]} />
      </View>
    </Animated.View>
  );
}

function Crate({ cell, size, cs, delay, duration, bold }: { cell: number; size: number; cs: number; delay: number; duration: number; bold: boolean }) {
  const { x, y } = useCellPosition(cell, size, cs, delay, duration);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }, { translateY: y.value }] }));
  const s = cs * 0.92;
  return (
    <Animated.View style={[{ position: 'absolute', left: cs * 0.04, top: cs * 0.04, width: s, height: s }, style]} accessibilityLabel="Crate">
      <View style={[styles.crate, { width: s, height: s, borderWidth: bold ? 3 : 2 }]}>
        <View style={[styles.plank, { width: s * 1.3, transform: [{ rotate: '45deg' }] }]} />
        <View style={[styles.plank, { width: s * 1.3, transform: [{ rotate: '-45deg' }] }]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: { backgroundColor: C.floor, borderColor: C.woodDark, borderRadius: 14, overflow: 'hidden' },
  wall: { position: 'absolute', backgroundColor: C.wood, borderColor: C.woodDark },
  cell: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
  hole: { backgroundColor: C.hole, borderColor: '#6B4A2E' },
  crate: { backgroundColor: C.crate, borderColor: C.woodDark, borderRadius: 4, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  plank: { position: 'absolute', height: 3, backgroundColor: C.woodDark, opacity: 0.6 },
});

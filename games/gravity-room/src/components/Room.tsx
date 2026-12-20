import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { GOAL, SPIKE, WALL, type Room as RoomT } from '../engine/room';
import { C, MARBLES, RAINBOW, ROOMS, type MarbleLook, type RoomStyle } from '../theme';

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
  marble: number; // which marble from the jar (MARBLES)
  look?: number; // which room style (ROOMS)
  bump?: number; // goes up each time something lands: the room gives a little squash
};

/** The room: walls, spikes and the hole turn with it; the marble and crates roll inside. */
export function Room({ room, turns, ball, crates, rollCells, outcome, width, bold, marble, look = 0, bump = 0 }: Props) {
  const { size, cells } = room;
  const st = ROOMS[look] ?? ROOMS[0];
  const frame = Math.max(4, Math.round(width * 0.028)) + (bold ? 1 : 0);
  const inner = width - frame * 2;
  const cs = inner / size; // cell size
  const angle = useSharedValue(turns * 90);
  const squash = useSharedValue(1);

  useEffect(() => {
    angle.set(withTiming(turns * 90, { duration: TURN_MS, easing: Easing.inOut(Easing.cubic) }));
  }, [turns, angle]);
  useEffect(() => {
    if (bump > 0) squash.set(withSequence(withTiming(0.975, { duration: 70 }), withSpring(1, { damping: 8, stiffness: 260 })));
  }, [bump, squash]);

  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.get()}deg` }] }));
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: squash.get() }] }));
  const rollMs = Math.max(140, rollCells * ROLL_MS_PER_CELL);
  const goal = cells.indexOf(GOAL);

  return (
    <Animated.View style={[{ width, height: width }, pulse]}>
      {/* a soft round glow behind the room: it looks the same however the room is turned */}
      <View pointerEvents="none" style={[styles.halo, { width: width * 1.3, height: width * 1.3, borderRadius: width, left: -width * 0.15, top: -width * 0.15 }]} />
      <Animated.View style={[{ width, height: width }, spin]}>
        <View style={[styles.frame, { width, height: width, borderWidth: frame, borderColor: st.frame, backgroundColor: st.floor, borderRadius: frame * 2.6 }]}>
          {/* checker floor */}
          {cells.map((c, i) => {
            const x = i % size;
            const y = Math.floor(i / size);
            if (c === WALL || (x + y) % 2 === 0) return null;
            return <View key={`f${i}`} style={{ position: 'absolute', left: x * cs, top: y * cs, width: cs, height: cs, backgroundColor: st.floorAlt }} />;
          })}
          {cells.map((c, i) => {
            const left = (i % size) * cs;
            const top = Math.floor(i / size) * cs;
            if (c === WALL) return <Wall key={i} left={left} top={top} cs={cs} st={st} bold={bold} />;
            if (c === SPIKE) return <Mine key={i} left={left} top={top} cs={cs} />;
            return null;
          })}
          {goal >= 0 ? <Hole left={(goal % size) * cs} top={Math.floor(goal / size) * cs} cs={cs} bold={bold} win={outcome === 'win'} delay={TURN_MS + rollMs} /> : null}
          {crates.map((p, k) => (
            <Crate key={k} cell={p} size={size} cs={cs} delay={TURN_MS} duration={rollMs} bold={bold} />
          ))}
          <Marble cell={ball} size={size} cs={cs} delay={TURN_MS} duration={rollMs} outcome={outcome} look={MARBLES[marble % MARBLES.length]} />
        </View>
      </Animated.View>
    </Animated.View>
  );
}

/** A wall block with a bevel: light top-left edge, dark bottom-right edge. */
function Wall({ left, top, cs, st, bold }: { left: number; top: number; cs: number; st: RoomStyle; bold: boolean }) {
  const b = Math.max(1.5, cs * 0.09);
  return (
    <View
      style={{
        position: 'absolute',
        left,
        top,
        width: cs + 0.5,
        height: cs + 0.5,
        backgroundColor: st.wall,
        borderTopWidth: b,
        borderLeftWidth: b,
        borderBottomWidth: b * (bold ? 1.6 : 1.2),
        borderRightWidth: b * (bold ? 1.6 : 1.2),
        borderTopColor: st.wallLight,
        borderLeftColor: st.wallLight,
        borderBottomColor: st.wallDark,
        borderRightColor: st.wallDark,
        borderRadius: cs * 0.12,
      }}
    />
  );
}

/** Spikes: a red spiky mine (it looks the same from every side, so it reads the same however the room turns). */
function Mine({ left, top, cs }: { left: number; top: number; cs: number }) {
  const core = cs * 0.46;
  const sw = cs * 0.2;
  const sh = cs * 0.24;
  return (
    <View style={{ position: 'absolute', left, top, width: cs, height: cs }} accessibilityLabel="Spikes">
      <View style={{ position: 'absolute', left: cs * 0.08, top: cs * 0.08, width: cs * 0.84, height: cs * 0.84, borderRadius: cs, backgroundColor: 'rgba(224,48,78,0.13)' }} />
      {[0, 45, 90, 135, 180, 225, 270, 315].map((d) => (
        <View key={d} style={[StyleSheet.absoluteFill, { transform: [{ rotate: `${d}deg` }] }]}>
          <View
            style={{
              position: 'absolute',
              left: (cs - sw) / 2,
              top: cs * 0.06,
              width: 0,
              height: 0,
              borderLeftWidth: sw / 2,
              borderRightWidth: sw / 2,
              borderBottomWidth: sh,
              borderLeftColor: 'transparent',
              borderRightColor: 'transparent',
              borderBottomColor: d % 90 === 0 ? C.spike : '#B8203C',
            }}
          />
        </View>
      ))}
      <LinearGradient colors={['#FF6B83', C.spike, '#8E0F26']} start={{ x: 0.2, y: 0.1 }} end={{ x: 0.8, y: 0.95 }} style={{ position: 'absolute', left: (cs - core) / 2, top: (cs - core) / 2, width: core, height: core, borderRadius: core }} />
      <View style={{ position: 'absolute', left: cs / 2 - core * 0.28, top: cs / 2 - core * 0.3, width: core * 0.26, height: core * 0.26, borderRadius: core, backgroundColor: 'rgba(255,255,255,0.75)' }} />
    </View>
  );
}

/** The hole: dark, deep, with a gently pulsing golden ring so the eye finds it at once. */
function Hole({ left, top, cs, bold, win, delay }: { left: number; top: number; cs: number; bold: boolean; win: boolean; delay: number }) {
  const still = useReducedMotion();
  const p = useSharedValue(0);
  const burst = useSharedValue(0);
  useEffect(() => {
    if (!still) p.set(withRepeat(withTiming(1, { duration: 1100, easing: Easing.inOut(Easing.sin) }), -1, true));
  }, [p, still]);
  useEffect(() => {
    if (win) burst.set(withDelay(delay, withTiming(1, { duration: 650, easing: Easing.out(Easing.cubic) })));
    else burst.set(0);
  }, [win, delay, burst]);
  const ring = useAnimatedStyle(() => ({ opacity: 0.45 + p.get() * 0.45, transform: [{ scale: 0.92 + p.get() * 0.1 }] }));
  const pop = useAnimatedStyle(() => ({ opacity: burst.get() > 0 ? 1 - burst.get() : 0, transform: [{ scale: 0.8 + burst.get() * 1.8 }] }));
  const d = cs * 0.74;
  return (
    <View style={{ position: 'absolute', left, top, width: cs, height: cs, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Hole">
      <Animated.View style={[{ position: 'absolute', width: cs * 0.98, height: cs * 0.98, borderRadius: cs, borderWidth: Math.max(2, cs * 0.07), borderColor: C.gold }, ring]} />
      <Animated.View style={[{ position: 'absolute', width: cs, height: cs, borderRadius: cs, borderWidth: Math.max(2, cs * 0.08), borderColor: '#FFE08A' }, pop]} />
      <View style={{ width: d, height: d, borderRadius: d, overflow: 'hidden', borderWidth: bold ? 3 : 2, borderColor: '#6B4A2E' }}>
        <LinearGradient colors={['#000000', '#2A1A10', '#5A3A22']} start={{ x: 0.3, y: 0 }} end={{ x: 0.7, y: 1 }} style={StyleSheet.absoluteFill} />
      </View>
    </View>
  );
}

/** Slide to a cell after the room has finished turning. Also reports how far it went (for the marble's spin). */
function useCellPosition(cell: number, size: number, cs: number, delay: number, duration: number) {
  const x = useSharedValue((cell % size) * cs);
  const y = useSharedValue(Math.floor(cell / size) * cs);
  useEffect(() => {
    const cfg = { duration, easing: Easing.in(Easing.quad) }; // speeds up like a real fall
    x.set(withDelay(delay, withTiming((cell % size) * cs, cfg)));
    y.set(withDelay(delay, withTiming(Math.floor(cell / size) * cs, cfg)));
  }, [cell, size, cs, delay, duration, x, y]);
  return { x, y };
}

function Marble({ cell, size, cs, delay, duration, outcome, look }: { cell: number; size: number; cs: number; delay: number; duration: number; outcome: Props['outcome']; look: MarbleLook }) {
  const { x, y } = useCellPosition(cell, size, cs, delay, duration);
  const scale = useSharedValue(1);
  const flash = useSharedValue(0);
  const roll = useSharedValue(0);
  const last = useRef(cell);

  // The swirl turns as the marble rolls: about a third of a turn per cell
  useEffect(() => {
    const from = last.current;
    last.current = cell;
    const moved = (cell % size) - (from % size) + (Math.floor(cell / size) - Math.floor(from / size));
    if (moved) roll.set(withDelay(delay, withTiming(roll.get() + moved * 120, { duration, easing: Easing.in(Easing.quad) })));
  }, [cell, size, delay, duration, roll]);

  useEffect(() => {
    if (outcome === 'win') scale.set(withDelay(delay + duration, withTiming(0.15, { duration: 260 }))); // drops into the hole
    else if (outcome === 'dead') {
      flash.set(withDelay(delay + duration, withTiming(1, { duration: 120 })));
      scale.set(withDelay(delay + duration, withSequence(withTiming(1.25, { duration: 90 }), withSpring(1))));
    } else {
      scale.set(1);
      flash.set(0);
    }
  }, [outcome, delay, duration, scale, flash]);
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { scale: scale.get() }],
  }));
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${roll.get()}deg` }] }));
  const red = useAnimatedStyle(() => ({ opacity: flash.get() }));
  const d = cs * 0.84;
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: cs, height: cs, alignItems: 'center', justifyContent: 'center' }, style]} accessibilityLabel="Marble">
      <MarbleBall look={look} d={d} turn={turn} />
      <Animated.View style={[{ position: 'absolute', width: d, height: d, borderRadius: d, backgroundColor: C.spike }, red]} />
    </Animated.View>
  );
}

/** A glossy glass marble. Used in the room and, standing still, in the marble jar. */
export function MarbleBall({ look, d, turn }: { look: MarbleLook; d: number; turn?: ReturnType<typeof useAnimatedStyle> }) {
  return (
    <View style={{ width: d, height: d, borderRadius: d, overflow: 'hidden', borderWidth: Math.max(1, d * 0.04), borderColor: 'rgba(0,0,0,0.22)' }}>
      {look.rainbow ? (
        <LinearGradient colors={[...RAINBOW]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      ) : (
        <LinearGradient colors={[look.body, look.deep]} start={{ x: 0.25, y: 0.1 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
      )}
      <Animated.View style={[StyleSheet.absoluteFill, turn]}>
        <View style={{ position: 'absolute', width: d * 1.05, height: d * 0.26, borderRadius: d, backgroundColor: look.swirl, opacity: 0.85, top: d * 0.36, left: -d * 0.05, transform: [{ rotate: '-30deg' }] }} />
        <View style={{ position: 'absolute', width: d * 0.8, height: d * 0.16, borderRadius: d, backgroundColor: look.swirl2, opacity: 0.9, top: d * 0.58, left: d * 0.12, transform: [{ rotate: '24deg' }] }} />
        {look.sparkle
          ? [
              [0.25, 0.25],
              [0.62, 0.3],
              [0.45, 0.7],
              [0.72, 0.62],
            ].map(([sx, sy], k) => <View key={k} style={{ position: 'absolute', left: d * sx, top: d * sy, width: d * 0.07, height: d * 0.07, borderRadius: d, backgroundColor: '#FFFFFF', opacity: 0.9 }} />)
          : null}
      </Animated.View>
      {/* the shine stays still while the colours spin: that's what makes it look like glass */}
      <View style={{ position: 'absolute', width: d * 0.3, height: d * 0.22, borderRadius: d, backgroundColor: 'rgba(255,255,255,0.9)', top: d * 0.12, left: d * 0.17, transform: [{ rotate: '-25deg' }] }} />
      <View style={{ position: 'absolute', width: d * 0.1, height: d * 0.1, borderRadius: d, backgroundColor: 'rgba(255,255,255,0.6)', bottom: d * 0.16, right: d * 0.18 }} />
    </View>
  );
}

function Crate({ cell, size, cs, delay, duration, bold }: { cell: number; size: number; cs: number; delay: number; duration: number; bold: boolean }) {
  const { x, y } = useCellPosition(cell, size, cs, delay, duration);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }] }));
  const s = cs * 0.92;
  return (
    <Animated.View style={[{ position: 'absolute', left: cs * 0.04, top: cs * 0.04, width: s, height: s }, style]} accessibilityLabel="Crate">
      <View style={[styles.crate, { width: s, height: s, borderWidth: bold ? 3 : 2, borderRadius: s * 0.12 }]}>
        <LinearGradient colors={['#DDA266', '#B7783E', '#91592A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={[styles.plank, { width: s * 1.3, height: Math.max(2, s * 0.1), transform: [{ rotate: '45deg' }] }]} />
        <View style={[styles.plank, { width: s * 1.3, height: Math.max(2, s * 0.1), transform: [{ rotate: '-45deg' }] }]} />
        <View style={[styles.inset, { borderWidth: Math.max(1.5, s * 0.07), borderRadius: s * 0.08 }]} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  halo: { position: 'absolute', backgroundColor: 'rgba(255,255,255,0.45)' },
  frame: { overflow: 'hidden' },
  crate: { borderColor: '#6E4220', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  plank: { position: 'absolute', backgroundColor: '#7A4A22', opacity: 0.55 },
  inset: { position: 'absolute', left: '8%', right: '8%', top: '8%', bottom: '8%', borderColor: 'rgba(110,66,32,0.45)' },
});

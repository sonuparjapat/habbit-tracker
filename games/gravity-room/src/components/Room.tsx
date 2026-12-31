import { useEffect, useRef } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Animated, { Easing, ZoomIn, ZoomOut, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import { CRUMBLE, GEM, GOAL, PORTAL, SPIKE, WALL, type Room as RoomT } from '../engine/room';
import { FLOOR_ART, FRAME_ART, GLASS_ART, MARBLE_ART, THING, WALL_ART } from '../pictures';
import { C, MARBLES, ROOMS, type MarbleLook } from '../theme';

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
  gems?: number[]; // gems still to collect (the hole stays closed until they are all taken)
  crumbled?: number[]; // crumbling tiles that have turned to stone
  warp?: [number, number] | null; // this move the marble went through the portals
  lightAt?: number | null; // lights out: only cells near this one can be seen
};

/** The room: walls, spikes and the hole turn with it; the marble and crates roll inside. */
export function Room({ room, turns, ball, crates, rollCells, outcome, width, bold, marble, look = 0, bump = 0, gems = [], crumbled = [], warp = null, lightAt = null }: Props) {
  const { size, cells } = room;
  const style = ROOMS[look] ? look : 0;
  const st = ROOMS[style];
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
      <Image source={THING.halo} style={{ position: 'absolute', width: width * 1.5, height: width * 1.5, left: -width * 0.25, top: -width * 0.25 }} />
      <Animated.View style={[{ width, height: width }, spin]}>
        <View style={[styles.frame, { width, height: width, borderWidth: frame, borderColor: st.frame, backgroundColor: st.floor, borderRadius: frame * 2.6 }]}>
          {/* the floor, in light and dark tiles */}
          {cells.map((c, i) => (c === WALL ? null : <Tile key={`f${i}`} art={FLOOR_ART[style][((i % size) + Math.floor(i / size)) % 2]} left={(i % size) * cs} top={Math.floor(i / size) * cs} cs={cs} />))}
          {cells.map((c, i) => {
            const left = (i % size) * cs;
            const top = Math.floor(i / size) * cs;
            if (c === WALL) return <Wall key={i} left={left} top={top} cs={cs} look={style} cell={i} bold={bold} />;
            if (c === SPIKE) return <Tile key={i} art={THING.mine} left={left} top={top} cs={cs} pad={cs * 0.04} label="Spikes" />;
            if (c === CRUMBLE)
              return crumbled.includes(i) ? (
                <Animated.View key={`s${i}`} entering={ZoomIn.delay(TURN_MS + rollMs).springify()} style={{ position: 'absolute', left, top, width: cs, height: cs }}>
                  <Wall left={0} top={0} cs={cs} look={style} cell={i} bold={bold} />
                </Animated.View>
              ) : (
                <Tile key={`c${i}`} art={THING.crumble} left={left} top={top} cs={cs} label="Crumbling tile" />
              );
            if (c === PORTAL) return <Portal key={i} left={left} top={top} cs={cs} />;
            if (c === GEM && gems.includes(i)) return <Gem key={`g${i}`} left={left} top={top} cs={cs} />;
            return null;
          })}
          {/* lights out: darkness over every cell more than two steps from the marble (the hole still glows) */}
          {lightAt !== null
            ? cells.map((_, i) => {
                const far = Math.abs((i % size) - (lightAt % size)) + Math.abs(Math.floor(i / size) - Math.floor(lightAt / size));
                if (far <= 2 || i === goal) return null;
                return <View key={`d${i}`} pointerEvents="none" style={{ position: 'absolute', left: (i % size) * cs - 0.5, top: Math.floor(i / size) * cs - 0.5, width: cs + 1, height: cs + 1, backgroundColor: far === 3 ? 'rgba(12,16,34,0.82)' : 'rgba(12,16,34,0.96)' }} />;
              })
            : null}
          {goal >= 0 ? <Hole left={(goal % size) * cs} top={Math.floor(goal / size) * cs} cs={cs} bold={bold} win={outcome === 'win'} delay={TURN_MS + rollMs} closed={gems.length > 0} /> : null}
          {crates.map((p, k) => (
            <Crate key={k} cell={p} size={size} cs={cs} delay={TURN_MS} duration={rollMs} bold={bold} />
          ))}
          <Marble cell={ball} size={size} cs={cs} delay={TURN_MS} duration={rollMs} outcome={outcome} look={MARBLES[marble % MARBLES.length]} warp={warp} />
        </View>
        <Image source={FRAME_ART[style]} style={{ position: 'absolute', left: 0, top: 0, width, height: width }} />
      </Animated.View>
    </Animated.View>
  );
}

/** A picture that fills one cell. `pad` makes it a little larger than the cell (for glows and spikes). */
function Tile({ art, left = 0, top = 0, cs, pad = 0, label }: { art: number; left?: number; top?: number; cs: number; pad?: number; label?: string }) {
  return <Image source={art} accessibilityLabel={label} style={{ position: 'absolute', left: left - pad, top: top - pad, width: cs + pad * 2 + 0.5, height: cs + pad * 2 + 0.5 }} />;
}

/** A wall block. The "bold outlines" setting draws a dark line around it. */
function Wall({ left, top, cs, look, cell, bold }: { left: number; top: number; cs: number; look: number; cell: number; bold: boolean }) {
  return (
    <>
      <Tile art={WALL_ART[look][(cell * 7) % 3 === 0 ? 1 : 0]} left={left} top={top} cs={cs} />
      {bold ? <View style={{ position: 'absolute', left, top, width: cs, height: cs, borderRadius: cs * 0.13, borderWidth: Math.max(2, cs * 0.06), borderColor: ROOMS[look].wallDark }} /> : null}
    </>
  );
}

/** The hole: dark, deep, with a gently pulsing golden ring so the eye finds it at once. */
function Hole({ left, top, cs, bold, win, delay, closed = false }: { left: number; top: number; cs: number; bold: boolean; win: boolean; delay: number; closed?: boolean }) {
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
  return (
    <View style={{ position: 'absolute', left, top, width: cs, height: cs, alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Hole">
      <Tile art={THING.hole} cs={cs} />
      <Animated.View style={[{ position: 'absolute', width: cs * 0.98, height: cs * 0.98, borderRadius: cs, borderWidth: Math.max(2, cs * (bold ? 0.07 : 0.04)), borderColor: '#FFE08A' }, ring]} />
      <Animated.View style={[{ position: 'absolute', width: cs, height: cs, borderRadius: cs, borderWidth: Math.max(2, cs * 0.08), borderColor: '#FFE08A' }, pop]} />
      {/* closed: a steel lid with a gem in it, until every gem is collected */}
      {closed ? (
        <Animated.View exiting={ZoomOut.duration(300)} style={StyleSheet.absoluteFill} accessibilityLabel="Hole closed: collect the gems">
          <Tile art={THING.lid} cs={cs} />
        </Animated.View>
      ) : null}
    </View>
  );
}

/** Slide to a cell after the room has finished turning. Also reports how far it went (for the marble's spin). */
function useCellPosition(cell: number, size: number, cs: number, delay: number, duration: number, warp: [number, number] | null = null) {
  const x = useSharedValue((cell % size) * cs);
  const y = useSharedValue(Math.floor(cell / size) * cs);
  const from = useRef(cell);
  useEffect(() => {
    const cx = (c: number) => (c % size) * cs;
    const cy = (c: number) => Math.floor(c / size) * cs;
    const start = from.current;
    from.current = cell;
    if (warp && start !== cell) {
      // into the first portal, out of the other at once, then on to where it stops
      const steps = (a: number, b: number) => Math.abs((a % size) - (b % size)) + Math.abs(Math.floor(a / size) - Math.floor(b / size));
      const a = steps(start, warp[0]);
      const b = steps(warp[1], cell);
      const d1 = Math.max(60, (duration * a) / Math.max(1, a + b));
      const d2 = Math.max(60, duration - d1);
      x.set(withDelay(delay, withSequence(withTiming(cx(warp[0]), { duration: d1 }), withTiming(cx(warp[1]), { duration: 0 }), withTiming(cx(cell), { duration: d2 }))));
      y.set(withDelay(delay, withSequence(withTiming(cy(warp[0]), { duration: d1 }), withTiming(cy(warp[1]), { duration: 0 }), withTiming(cy(cell), { duration: d2 }))));
      return;
    }
    const cfg = { duration, easing: Easing.in(Easing.quad) }; // speeds up like a real fall
    x.set(withDelay(delay, withTiming(cx(cell), cfg)));
    y.set(withDelay(delay, withTiming(cy(cell), cfg)));
  }, [cell, size, cs, delay, duration, x, y, warp]);
  return { x, y };
}

/** A gem to collect: a cut blue stone with a shine. */
function Gem({ left, top, cs }: { left: number; top: number; cs: number }) {
  return (
    <Animated.View exiting={ZoomOut.duration(250)} style={{ position: 'absolute', left, top, width: cs, height: cs }} accessibilityLabel="Gem">
      <Tile art={THING.gem} cs={cs} />
    </Animated.View>
  );
}

/** A portal: a ring with a swirl of light that slowly spins. */
function Portal({ left, top, cs }: { left: number; top: number; cs: number }) {
  const still = useReducedMotion();
  const r = useSharedValue(0);
  useEffect(() => {
    if (!still) r.set(withRepeat(withTiming(360, { duration: 2400, easing: Easing.linear }), -1, false));
  }, [r, still]);
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${r.get()}deg` }] }));
  return (
    <View style={{ position: 'absolute', left, top, width: cs, height: cs }} accessibilityLabel="Portal">
      <Tile art={THING.portal} cs={cs} />
      <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: cs, height: cs }, spin]}>
        <Tile art={THING.swirl} cs={cs} />
      </Animated.View>
    </View>
  );
}

function Marble({ cell, size, cs, delay, duration, outcome, look, warp }: { cell: number; size: number; cs: number; delay: number; duration: number; outcome: Props['outcome']; look: MarbleLook; warp: [number, number] | null }) {
  const { x, y } = useCellPosition(cell, size, cs, delay, duration, warp);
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

/**
 * A glass marble. Used in the room and, standing still, in the marble jar.
 * The coloured core turns while the shine stays still: that's what makes it look like glass.
 */
export function MarbleBall({ look, d, turn }: { look: MarbleLook; d: number; turn?: ReturnType<typeof useAnimatedStyle> }) {
  const p = d * 1.066; // the ball is 120 wide in its 128-wide picture
  return (
    <View style={{ width: d, height: d }}>
      <Animated.View style={[{ position: 'absolute', left: (d - p) / 2, top: (d - p) / 2, width: p, height: p }, turn]}>
        <Image source={MARBLE_ART[MARBLES.indexOf(look)]} style={{ width: p, height: p }} />
      </Animated.View>
      <Image source={GLASS_ART} style={{ position: 'absolute', left: (d - p) / 2, top: (d - p) / 2, width: p, height: p }} />
    </View>
  );
}

function Crate({ cell, size, cs, delay, duration, bold }: { cell: number; size: number; cs: number; delay: number; duration: number; bold: boolean }) {
  const { x, y } = useCellPosition(cell, size, cs, delay, duration);
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }, { translateY: y.get() }] }));
  return (
    <Animated.View style={[{ position: 'absolute', left: 0, top: 0, width: cs, height: cs }, style]} accessibilityLabel="Crate">
      <Tile art={THING.crate} cs={cs} />
      {bold ? <View style={{ position: 'absolute', left: cs * 0.03, top: cs * 0.03, width: cs * 0.94, height: cs * 0.94, borderRadius: cs * 0.1, borderWidth: 2.5, borderColor: '#4A2A10' }} /> : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  frame: { overflow: 'hidden' },
});

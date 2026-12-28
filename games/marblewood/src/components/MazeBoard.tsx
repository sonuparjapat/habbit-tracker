import { memo, useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type SharedValue } from 'react-native-reanimated';
import { WALL, type Built } from '../engine/maze';
import { useBoard, useMarble } from '../store';
import { BOARDS, C, KEY_COLORS, MARBLES } from '../theme';

/** Width of the walnut frame around the maze, for a given cell size. */
export const frameOf = (cell: number) => Math.max(8, Math.round(cell * 0.32));

type Props = {
  level: Built;
  cell: number;
  /** Marble position in cells (moved every frame without re-drawing the board). */
  bx: SharedValue<number>;
  by: SharedValue<number>;
  /** 1 = normal size, shrinks to 0 while falling into a hole. */
  scale: SharedValue<number>;
  keysTaken: readonly boolean[];
  /** Route cells to light up (coached first maze). */
  trail: readonly number[] | null;
  gemsTaken?: readonly boolean[];
  /** Lights out: the cell the marble is in (only cells near it can be seen). */
  light?: number | null;
};

/**
 * The wooden maze: a walnut frame, a maple floor, dark wooden walls, holes, mud, keys and doors,
 * the goal cup and the glass marble. The board itself only redraws when a key opens a door.
 */
export function MazeBoard({ level, cell, bx, by, scale, keysTaken, trail, gemsTaken = [], light = null }: Props) {
  const shut = level.gems.some((_, i) => !gemsTaken[i]);
  const frame = frameOf(cell);
  const b = BOARDS[useBoard()] ?? BOARDS[0];
  return (
    <View style={{ padding: frame, borderRadius: frame * 1.4, backgroundColor: b.frame, boxShadow: `0 5px 0 ${b.frameDark}, 0 12px 22px rgba(50,30,10,0.25), inset 0 0 0 3px rgba(255,255,255,0.15)`, alignSelf: 'center' }}>
      <View style={{ width: level.w * cell, height: level.h * cell, backgroundColor: b.floor, borderRadius: 6, overflow: 'hidden' }} accessibilityLabel="Maze board">
        <Floor level={level} cell={cell} line={b.floorLine} />
        {trail ? <Trail level={level} cell={cell} trail={trail} /> : null}
        <Goal x={level.goal.x} y={level.goal.y} cell={cell} shut={shut} />
        <Walls level={level} cell={cell} keysTaken={keysTaken} wall={b.wall} />
        {level.keys.map((k, i) => (keysTaken[i] ? null : <KeyIcon key={i} x={k.x} y={k.y} cell={cell} color={KEY_COLORS[k.color]} />))}
        {level.gems.map((g, i) => (gemsTaken[i] ? null : <Gem key={`g${i}`} x={g.x} y={g.y} cell={cell} />))}
        {light !== null ? <Dark level={level} cell={cell} light={light} /> : null}
        <Marble bx={bx} by={by} scale={scale} cell={cell} r={level.r} />
      </View>
    </View>
  );
}

/** Floor boards, mud and holes: drawn once per level. */
const Floor = memo(function Floor({ level, cell, line }: { level: Built; cell: number; line: string }) {
  return (
    <>
      {Array.from({ length: level.h }, (_, y) => (
        <View key={`p${y}`} style={{ position: 'absolute', left: 0, top: (y + 1) * cell - 1, width: level.w * cell, height: 1, backgroundColor: line }} />
      ))}
      {level.mud.map((c) => (
        <View key={`m${c}`} style={{ position: 'absolute', left: (c % level.w) * cell, top: Math.floor(c / level.w) * cell, width: cell, height: cell, backgroundColor: C.mud, opacity: 0.55 }}>
          <View style={{ position: 'absolute', left: cell * 0.2, top: cell * 0.25, width: cell * 0.16, height: cell * 0.16, borderRadius: cell, backgroundColor: '#6E5230' }} />
          <View style={{ position: 'absolute', left: cell * 0.6, top: cell * 0.55, width: cell * 0.12, height: cell * 0.12, borderRadius: cell, backgroundColor: '#6E5230' }} />
        </View>
      ))}
      {level.ice.map((c) => (
        <View key={`i${c}`} style={{ position: 'absolute', left: (c % level.w) * cell, top: Math.floor(c / level.w) * cell, width: cell, height: cell, backgroundColor: '#BFE6FA', opacity: 0.85 }}>
          <View style={{ position: 'absolute', left: cell * 0.15, top: cell * 0.2, width: cell * 0.45, height: Math.max(1.5, cell * 0.05), backgroundColor: '#FFFFFF', transform: [{ rotate: '-30deg' }] }} />
          <View style={{ position: 'absolute', left: cell * 0.45, top: cell * 0.6, width: cell * 0.35, height: Math.max(1.5, cell * 0.05), backgroundColor: '#FFFFFF', transform: [{ rotate: '-30deg' }] }} />
        </View>
      ))}
      {level.boosts.map((bb) => (
        <View key={`b${bb.cell}`} style={{ position: 'absolute', left: (bb.cell % level.w) * cell + cell * 0.08, top: Math.floor(bb.cell / level.w) * cell + cell * 0.08, width: cell * 0.84, height: cell * 0.84, borderRadius: cell * 0.18, backgroundColor: '#FFB020', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: `${Math.atan2(bb.dy, bb.dx) * (180 / Math.PI)}deg` }] }} accessibilityLabel="Boost pad">
          <Text style={{ fontSize: cell * 0.5, fontWeight: '900', color: '#7A3E00', marginTop: -cell * 0.06 }}>»</Text>
        </View>
      ))}
      {level.holes.map((h, i) => {
        const d = h.r * 2 * cell;
        return (
          <View
            key={`h${i}`}
            style={{ position: 'absolute', left: h.x * cell - d / 2, top: h.y * cell - d / 2, width: d, height: d, borderRadius: d, backgroundColor: C.hole, borderWidth: Math.max(1.5, cell * 0.04), borderColor: '#B58E5C', boxShadow: 'inset 0 3px 6px rgba(0,0,0,0.8)' }}
          />
        );
      })}
    </>
  );
});

const Walls = memo(function Walls({ level, cell, keysTaken, wall }: { level: Built; cell: number; keysTaken: readonly boolean[]; wall: string }) {
  const t = Math.max(3, WALL * cell);
  return (
    <>
      {level.walls.map((w, i) => {
        const open = w.door ? level.keys.some((k, j) => k.color === w.door && keysTaken[j]) : false;
        const left = Math.min(w.x1, w.x2) * cell - t / 2;
        const top = Math.min(w.y1, w.y2) * cell - t / 2;
        const width = Math.abs(w.x2 - w.x1) * cell + t;
        const height = Math.abs(w.y2 - w.y1) * cell + t;
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left,
              top,
              width,
              height,
              borderRadius: t / 2,
              backgroundColor: w.door ? KEY_COLORS[w.door] : wall,
              opacity: open ? 0.18 : 1,
              boxShadow: open ? 'none' : '0 2px 0 rgba(0,0,0,0.25)',
            }}
          />
        );
      })}
    </>
  );
});

function Trail({ level, cell, trail }: { level: Built; cell: number; trail: readonly number[] }) {
  return (
    <>
      {trail.map((c, i) => (
        <View
          key={`t${i}`}
          style={{ position: 'absolute', left: (c % level.w) * cell + cell * 0.4, top: Math.floor(c / level.w) * cell + cell * 0.4, width: cell * 0.2, height: cell * 0.2, borderRadius: cell, backgroundColor: C.glow, opacity: 0.85 }}
        />
      ))}
    </>
  );
}

/** The goal cup: a soft green dip with a slowly pulsing ring. */
function Goal({ x, y, cell, shut }: { x: number; y: number; cell: number; shut: boolean }) {
  const still = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!still) p.value = withRepeat(withTiming(1, { duration: 900 }), -1, true);
  }, [p, still]);
  const ring = useAnimatedStyle(() => ({ transform: [{ scale: 1 + p.value * 0.18 }], opacity: 0.9 - p.value * 0.5 }));
  const d = cell * 0.66;
  return (
    <>
      <Animated.View style={[{ position: 'absolute', left: x * cell - d * 0.7, top: y * cell - d * 0.7, width: d * 1.4, height: d * 1.4, borderRadius: d, borderWidth: 3, borderColor: C.glow }, ring]} />
      <View style={{ position: 'absolute', left: x * cell - d / 2, top: y * cell - d / 2, width: d, height: d, borderRadius: d, backgroundColor: C.accentDark, borderWidth: 3, borderColor: C.accent, boxShadow: 'inset 0 3px 6px rgba(0,0,0,0.6)' }} />
      {/* shut: a wooden lid with a gem slot, until every gem is taken */}
      {shut ? (
        <View style={{ position: 'absolute', left: x * cell - d / 2, top: y * cell - d / 2, width: d, height: d, borderRadius: d, backgroundColor: '#A8774A', borderWidth: 3, borderColor: '#6E4A26', alignItems: 'center', justifyContent: 'center' }} accessibilityLabel="Goal shut: collect the gems">
          <View style={{ width: d * 0.32, height: d * 0.32, backgroundColor: '#3FD6F5', borderWidth: 1.5, borderColor: '#0E7C96', transform: [{ rotate: '45deg' }] }} />
        </View>
      ) : null}
    </>
  );
}

/** A gem to collect: a cyan diamond with a shine. */
function Gem({ x, y, cell }: { x: number; y: number; cell: number }) {
  const s = cell * 0.36;
  return (
    <View style={{ position: 'absolute', left: x * cell - s / 2, top: y * cell - s / 2, width: s, height: s, transform: [{ rotate: '45deg' }], borderRadius: s * 0.15, backgroundColor: '#2FD4F2', borderWidth: Math.max(1.5, s * 0.1), borderColor: '#0E7C96', boxShadow: '0 0 8px rgba(47,212,242,0.8)' }} accessibilityLabel="Gem">
      <View style={{ position: 'absolute', left: s * 0.12, top: s * 0.12, width: s * 0.3, height: s * 0.3, backgroundColor: 'rgba(255,255,255,0.85)', borderRadius: s * 0.06 }} />
    </View>
  );
}

/** Lights out: darkness over every cell more than two steps from the marble (the goal still glows through). */
function Dark({ level, cell, light }: { level: Built; cell: number; light: number }) {
  const lx = light % level.w;
  const ly = Math.floor(light / level.w);
  const gx = Math.floor(level.goal.x);
  const gy = Math.floor(level.goal.y);
  return (
    <>
      {Array.from({ length: level.w * level.h }, (_, i) => {
        const x = i % level.w;
        const y = Math.floor(i / level.w);
        const far = Math.abs(x - lx) + Math.abs(y - ly);
        if (far <= 2 || (x === gx && y === gy)) return null;
        return <View key={`d${i}`} pointerEvents="none" style={{ position: 'absolute', left: x * cell - 0.5, top: y * cell - 0.5, width: cell + 1, height: cell + 1, backgroundColor: far === 3 ? 'rgba(14,18,30,0.8)' : 'rgba(14,18,30,0.96)' }} />;
      })}
    </>
  );
}

function KeyIcon({ x, y, cell, color }: { x: number; y: number; cell: number; color: string }) {
  const s = cell * 0.5;
  return (
    <View style={{ position: 'absolute', left: x * cell - s / 2, top: y * cell - s / 2, width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s * 0.55, height: s * 0.55, borderRadius: s, borderWidth: Math.max(2, s * 0.14), borderColor: color, position: 'absolute', top: 0 }} />
      <View style={{ width: Math.max(2, s * 0.14), height: s * 0.55, backgroundColor: color, position: 'absolute', top: s * 0.45 }} />
      <View style={{ width: s * 0.22, height: Math.max(2, s * 0.12), backgroundColor: color, position: 'absolute', top: s * 0.82, left: s * 0.5 }} />
    </View>
  );
}

/** The glass marble: a blue sphere with a highlight, moved by shared values (no re-render per frame). */
function Marble({ bx, by, scale, cell, r }: { bx: SharedValue<number>; by: SharedValue<number>; scale: SharedValue<number>; cell: number; r: number }) {
  const d = r * 2 * cell;
  const m = useMarble();
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: bx.value * cell - d / 2 }, { translateY: by.value * cell - d / 2 }, { scale: scale.value }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, style]}>
      <MarbleBall size={d} marble={m} />
    </Animated.View>
  );
}

/**
 * A glass marble picture: a shaded sphere (light top, deep bottom), an optional swirl ribbon
 * through the middle, and a bright highlight. Used on the board, the menu and in the marble bag.
 */
export function MarbleBall({ size: d, marble }: { size: number; marble: number }) {
  const m = MARBLES[marble] ?? MARBLES[0];
  return (
    <View style={{ width: d, height: d, borderRadius: d, overflow: 'hidden', backgroundColor: m.color, boxShadow: '0 3px 4px rgba(0,0,0,0.35)' }}>
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: d * 0.5, backgroundColor: m.deep, opacity: 0.55, borderTopLeftRadius: d, borderTopRightRadius: d }} />
      {m.swirl ? <View style={{ position: 'absolute', left: -d * 0.1, top: d * 0.4, width: d * 1.2, height: d * 0.18, borderRadius: d, backgroundColor: m.swirl, opacity: 0.85, transform: [{ rotate: '-28deg' }] }} /> : null}
      <View style={{ position: 'absolute', left: d * 0.2, top: d * 0.14, width: d * 0.32, height: d * 0.24, borderRadius: d, backgroundColor: 'rgba(255,255,255,0.8)' }} />
    </View>
  );
}

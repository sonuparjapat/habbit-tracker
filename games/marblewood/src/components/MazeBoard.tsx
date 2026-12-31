import { LinearGradient } from 'expo-linear-gradient';
import { memo, useEffect, type ReactNode } from 'react';
import { Image, StyleSheet, View, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, type AnimatedStyle, type SharedValue } from 'react-native-reanimated';
import { WALL, type Built } from '../engine/maze';
import { FLOOR_ART, FRAME_ART, GLASS_ART, KEY_ART, MARBLE_ART, THING } from '../pictures';
import { useBoard, useMarble } from '../store';
import { BOARDS, C, KEY_COLORS } from '../theme';

/** Width of the wooden frame around the maze, for a given cell size. */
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
  /** Lights out: only the wood close to the marble can be seen. */
  dark?: boolean;
};

/**
 * The wooden maze: a real wooden box with planks, round wooden walls, holes, mud, keys and doors,
 * the goal cup and the glass marble. The board itself only redraws when a key opens a door.
 */
export function MazeBoard({ level, cell, bx, by, scale, keysTaken, trail, gemsTaken = [], dark = false }: Props) {
  const shut = level.gems.some((_, i) => !gemsTaken[i]);
  const board = useBoard();
  const goal = <Goal x={level.goal.x} y={level.goal.y} cell={cell} shut={shut} />;
  return (
    <WoodBox board={board} width={level.w * cell} height={level.h * cell} frame={frameOf(cell)}>
      <Floor level={level} cell={cell} />
      {trail ? <Trail level={level} cell={cell} trail={trail} /> : null}
      {dark ? null : goal}
      <Walls level={level} cell={cell} keysTaken={keysTaken} wall={(BOARDS[board] ?? BOARDS[0]).wall} />
      {level.keys.map((k, i) => (keysTaken[i] ? null : <Thing key={i} art={KEY_ART[k.color]} x={k.x} y={k.y} cell={cell} size={0.72} />))}
      {level.gems.map((g, i) => (gemsTaken[i] ? null : <Thing key={`g${i}`} art={THING.gem} x={g.x} y={g.y} cell={cell} size={0.72} label="Gem" />))}
      {dark ? <Dark level={level} cell={cell} bx={bx} by={by} /> : null}
      {dark ? goal : null /* the cup glows through the dark */}
      <Marble bx={bx} by={by} scale={scale} cell={cell} r={level.r} />
    </WoodBox>
  );
}

/** The empty board: a frame with brass screws round a floor of planks. Also used on the menu and in the marble bag. */
export function WoodBox({ board, width, height, frame, children }: { board: number; width: number; height: number; frame: number; children?: ReactNode }) {
  const b = BOARDS[board] ?? BOARDS[0];
  const screw = frame * 0.8;
  const near = frame * 0.18;
  return (
    <View style={{ padding: frame, borderRadius: frame * 1.1, alignSelf: 'center', backgroundColor: b.frame, boxShadow: `0 5px 0 ${b.frameDark}, 0 14px 24px rgba(40,22,6,0.4)` }}>
      <Image source={FRAME_ART[board] ?? FRAME_ART[0]} style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', borderRadius: frame * 1.1 }]} resizeMode="cover" />
      <View style={[StyleSheet.absoluteFill, { borderRadius: frame * 1.1, boxShadow: 'inset 1px 2px 2px rgba(255,255,255,0.45), inset -1px -2px 3px rgba(0,0,0,0.35)' }]} />
      {[
        { left: near, top: near },
        { right: near, top: near },
        { left: near, bottom: near },
        { right: near, bottom: near },
      ].map((place, i) => (
        <Image key={i} source={THING.screw} style={[{ position: 'absolute', width: screw, height: screw }, place]} />
      ))}
      <View style={{ width, height, backgroundColor: b.floor, borderRadius: 4, overflow: 'hidden' }} accessibilityLabel="Maze board">
        <Image source={FLOOR_ART[board] ?? FLOOR_ART[0]} style={{ position: 'absolute', left: 0, top: 0, width, height }} resizeMode="cover" />
        <View style={[StyleSheet.absoluteFill, { boxShadow: `inset ${frame * 0.25}px ${frame * 0.35}px ${frame * 0.6}px rgba(40,20,5,0.5)` }]} />
        {children}
      </View>
    </View>
  );
}

/** A picture centred on a place of the board. `size` counts in cells. */
export function Thing({ art, x, y, cell, size, label }: { art: number; x: number; y: number; cell: number; size: number; label?: string }) {
  const s = cell * size;
  return <Image source={art} accessibilityLabel={label} style={{ position: 'absolute', left: x * cell - s / 2, top: y * cell - s / 2, width: s, height: s }} />;
}

/** Mud, ice, boost pads and holes: drawn once per level. */
const Floor = memo(function Floor({ level, cell }: { level: Built; cell: number }) {
  const at = (c: number) => ({ position: 'absolute' as const, left: (c % level.w) * cell, top: Math.floor(c / level.w) * cell, width: cell, height: cell });
  return (
    <>
      {level.mud.map((c) => (
        <Image key={`m${c}`} source={THING.mud} style={at(c)} />
      ))}
      {level.ice.map((c) => (
        <Image key={`i${c}`} source={THING.ice} style={at(c)} />
      ))}
      {level.boosts.map((bb) => (
        <Image key={`b${bb.cell}`} source={THING.boost} accessibilityLabel="Boost pad" style={[at(bb.cell), { transform: [{ rotate: `${Math.atan2(bb.dy, bb.dx) * (180 / Math.PI)}deg` }, { scale: 0.92 }] }]} />
      ))}
      {/* the hole itself is 98 of the picture's 128 pixels */}
      {level.holes.map((h, i) => (
        <Thing key={`h${i}`} art={THING.hole} x={h.x} y={h.y} cell={cell} size={h.r * 2 * (128 / 98)} />
      ))}
    </>
  );
});

/** Round wooden rods lit from the upper left. All shadows lie under all rods, so corners join cleanly. */
export const Walls = memo(function Walls({ level, cell, keysTaken, wall }: { level: Pick<Built, 'walls' | 'keys'>; cell: number; keysTaken: readonly boolean[]; wall: string }) {
  const t = Math.max(3, WALL * cell);
  const boxes = level.walls.map((w) => ({
    door: w.door,
    open: w.door ? level.keys.some((k, j) => k.color === w.door && keysTaken[j]) : false,
    upright: w.x1 === w.x2,
    box: {
      position: 'absolute' as const,
      left: Math.min(w.x1, w.x2) * cell - t / 2,
      top: Math.min(w.y1, w.y2) * cell - t / 2,
      width: Math.abs(w.x2 - w.x1) * cell + t,
      height: Math.abs(w.y2 - w.y1) * cell + t,
      borderRadius: t / 2,
    },
  }));
  return (
    <>
      {boxes.map(({ box, open }, i) =>
        open ? null : <View key={`s${i}`} style={[box, { left: box.left + t * 0.35, top: box.top + t * 0.6, backgroundColor: 'rgba(40,20,5,0.32)' }]} />,
      )}
      {boxes.map(({ box, open, door, upright }, i) => {
        const hex = door ? KEY_COLORS[door] : wall;
        return (
          <View key={i} style={[box, { backgroundColor: hex, opacity: open ? 0.18 : 1, overflow: 'hidden' }]}>
            <LinearGradient colors={['rgba(255,255,255,0.5)', 'rgba(255,255,255,0.08)', 'rgba(0,0,0,0.45)']} locations={[0, 0.45, 1]} start={{ x: 0, y: 0 }} end={upright ? { x: 1, y: 0 } : { x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
          </View>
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
          style={{ position: 'absolute', left: (c % level.w) * cell + cell * 0.4, top: Math.floor(c / level.w) * cell + cell * 0.4, width: cell * 0.2, height: cell * 0.2, borderRadius: cell, backgroundColor: '#FFD65A', boxShadow: '0 0 8px 2px rgba(255,190,40,0.9), inset 0 1px 1px #FFFFFF' }}
        />
      ))}
    </>
  );
}

/** The goal cup with a slowly pulsing ring. A wooden lid with a gem lies on it until every gem is taken. */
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
      <Animated.View style={[{ position: 'absolute', left: x * cell - d * 0.7, top: y * cell - d * 0.7, width: d * 1.4, height: d * 1.4, borderRadius: d, borderWidth: 2.5, borderColor: C.glow }, ring]} />
      <Thing art={THING.cup} x={x} y={y} cell={cell} size={0.86} />
      {shut ? <Thing art={THING.lid} x={x} y={y} cell={cell} size={0.86} label="Goal shut: collect the gems" /> : null}
    </>
  );
}

/** Lights out: a soft round light that follows the marble. Everything beyond the picture is covered by a wide dark border. */
function Dark({ level, cell, bx, by }: { level: Built; cell: number; bx: SharedValue<number>; by: SharedValue<number> }) {
  const light = Math.ceil(cell * 8);
  const around = Math.ceil(Math.max(level.w, level.h) * cell);
  const half = light / 2 + around;
  const move = useAnimatedStyle(() => ({ transform: [{ translateX: bx.value * cell - half }, { translateY: by.value * cell - half }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0, width: half * 2, height: half * 2, borderWidth: around, borderColor: 'rgba(14,18,30,0.96)' }, move]}>
      <Image source={THING.dark} style={{ width: light, height: light }} />
    </Animated.View>
  );
}

/** The marble on the board, moved by shared values (no re-render per frame). Its inside turns as it rolls. */
function Marble({ bx, by, scale, cell, r }: { bx: SharedValue<number>; by: SharedValue<number>; scale: SharedValue<number>; cell: number; r: number }) {
  const d = r * 2 * cell;
  const m = useMarble();
  const place = useAnimatedStyle(() => ({ transform: [{ translateX: bx.value * cell - d / 2 }, { translateY: by.value * cell - d / 2 }, { scale: scale.value }] }));
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${(bx.value + by.value) / r}rad` }] }));
  return (
    <Animated.View pointerEvents="none" style={[{ position: 'absolute', left: 0, top: 0 }, place]}>
      <MarbleBall size={d} marble={m} spin={spin} />
    </Animated.View>
  );
}

/** A glass marble: a shadow, the coloured inside (turned by `spin`) and the glass with its light, which never turns. */
export function MarbleBall({ size: d, marble, spin }: { size: number; marble: number; spin?: AnimatedStyle<ViewStyle> }) {
  // the marble is 120 of the picture's 128 pixels
  const s = d * (128 / 120);
  const pic = { position: 'absolute' as const, left: (d - s) / 2, top: (d - s) / 2, width: s, height: s };
  return (
    <View style={{ width: d, height: d }}>
      <View style={{ position: 'absolute', left: d * 0.12, top: d * 0.2, width: d * 0.94, height: d * 0.92, borderRadius: d, backgroundColor: 'rgba(30,14,2,0.28)', boxShadow: `0 0 ${d * 0.14}px rgba(30,14,2,0.5)` }} />
      <Animated.View style={[pic, spin]}>
        <Image source={MARBLE_ART[marble] ?? MARBLE_ART[0]} style={{ width: s, height: s }} />
      </Animated.View>
      <Image source={GLASS_ART} style={pic} />
    </View>
  );
}

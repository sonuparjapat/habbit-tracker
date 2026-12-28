import { forwardRef, useEffect, type ComponentRef } from 'react';
import { View } from 'react-native';
import Animated, { Keyframe, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { N } from '../engine/quilt';
import { useHoop } from '../store';
import { C, HOOPS } from '../theme';
import { Cloth, Patch, Pin, Scissors } from './Patch';

/** snip = the scissors are being dragged (draw scissors on the target square). */
export type Ghost = { cells: number[]; ok: boolean; fabric: number; snip?: boolean };
export type Fx = { key: number; cells: { i: number; fabric: number; gem: boolean }[] };

/** Width of the wooden hoop around the cloth, for a given cell size. */
export const frameOf = (cell: number) => Math.round(cell * 0.28);

/** Stitched-away patches shrink and fade. */
const vanish = new Keyframe({
  0: { opacity: 1, transform: [{ scale: 1 }, { rotate: '0deg' }] },
  100: { opacity: 0, transform: [{ scale: 0.2 }, { rotate: '25deg' }] },
}).duration(420);

type Props = {
  cells: readonly number[];
  gems: readonly boolean[];
  /** Pinned patches (they survive one stitch). */
  pins?: readonly boolean[];
  cell: number;
  ghost: Ghost | null;
  /** Cells that would be stitched away if the piece is dropped here. */
  willClear: ReadonlySet<number> | null;
  /** Cells to make glow (coached step or hint). */
  glow: readonly number[] | null;
  fx: Fx | null;
};

/**
 * The quilting hoop: a wooden frame around 8×8 squares of linen. Patches, buttons, the drop
 * preview (ghost), lines about to be stitched, a glowing target and the clearing animation.
 * The ref is on the cloth itself, so the game can measure where cells are on screen.
 */
export const Board = forwardRef<ComponentRef<typeof View>, Props>(function Board({ cells, gems, pins, cell, ghost, willClear, glow, fx }, ref) {
  const frame = frameOf(cell);
  const h = HOOPS[useHoop()] ?? HOOPS[0];
  const ghostSet = new Set(ghost?.cells ?? []);
  return (
    <View style={{ padding: frame, borderRadius: frame * 2.2, backgroundColor: h.wood, boxShadow: `0 4px 0 ${h.woodDark}, 0 10px 20px rgba(70,40,20,0.22), inset 0 0 0 3px rgba(255,255,255,0.2)`, alignSelf: 'center' }}>
      <View ref={ref} collapsable={false} style={{ width: cell * N, height: cell * N }} accessibilityLabel="Quilting hoop">
        {cells.map((v, i) => {
          const r = Math.floor(i / N);
          const c = i % N;
          const pos = { position: 'absolute' as const, left: c * cell, top: r * cell };
          if (v === -1) return <View key={i} style={[pos, { width: cell, height: cell, padding: 3 }]}><View style={{ flex: 1, borderRadius: cell * 0.3, backgroundColor: h.woodDark, opacity: 0.55 }} /></View>;
          const lit = willClear?.has(i);
          return (
            <View key={i} style={pos}>
              {v > 0 ? <Patch size={cell} fabric={v} button={gems[i]} /> : ghostSet.has(i) && ghost && !ghost.snip ? <Patch size={cell} fabric={ghost.ok ? ghost.fabric : 1} faded /> : <Cloth size={cell} />}
              {v > 0 && pins?.[i] ? <Pin size={cell} /> : null}
              {lit ? <View pointerEvents="none" style={{ position: 'absolute', left: 1, top: 1, right: 1, bottom: 1, borderRadius: cell * 0.16, backgroundColor: 'rgba(255,250,220,0.55)', borderWidth: 2, borderColor: C.glow }} /> : null}
            </View>
          );
        })}
        {ghost && !ghost.ok
          ? ghost.cells.map((i) => (
              <View key={`x${i}`} pointerEvents="none" style={{ position: 'absolute', left: (i % N) * cell + 2, top: Math.floor(i / N) * cell + 2, width: cell - 4, height: cell - 4, borderRadius: cell * 0.16, borderWidth: 2, borderColor: C.bad, opacity: 0.6 }} />
            ))
          : null}
        {ghost?.snip && ghost.ok
          ? ghost.cells.map((i) => (
              <View key={`s${i}`} pointerEvents="none" style={{ position: 'absolute', left: (i % N) * cell, top: Math.floor(i / N) * cell, opacity: 0.9 }}>
                <Scissors size={cell} />
              </View>
            ))
          : null}
        {glow?.map((i) => <GlowCell key={`g${i}`} i={i} cell={cell} />)}
        {fx
          ? fx.cells.map((x) => (
              <Animated.View key={`${fx.key}-${x.i}`} entering={vanish} pointerEvents="none" style={{ position: 'absolute', left: (x.i % N) * cell, top: Math.floor(x.i / N) * cell }}>
                <Patch size={cell} fabric={x.fabric} button={x.gem} />
              </Animated.View>
            ))
          : null}
      </View>
    </View>
  );
});

/** A softly pulsing gold square: "put it here". */
function GlowCell({ i, cell }: { i: number; cell: number }) {
  const still = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!still) p.value = withRepeat(withTiming(1, { duration: 700 }), -1, true);
  }, [p, still]);
  const a = useAnimatedStyle(() => ({ opacity: 0.45 + p.value * 0.55 }));
  return (
    <Animated.View
      pointerEvents="none"
      style={[{ position: 'absolute', left: (i % N) * cell + 1, top: Math.floor(i / N) * cell + 1, width: cell - 2, height: cell - 2, borderRadius: cell * 0.18, borderWidth: 3, borderColor: C.glow, backgroundColor: 'rgba(242,181,46,0.18)' }, a]}
    />
  );
}

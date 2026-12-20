import { useEffect, useRef, useState } from 'react';
import { PanResponder, View, type GestureResponderEvent } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, ZoomIn } from 'react-native-reanimated';
import { SHAPE } from '../engine/quilt';
import { C } from '../theme';
import { PieceView } from './Patch';

export type DragHandlers = {
  start: (k: number, x: number, y: number) => boolean;
  move: (x: number, y: number) => void;
  end: (x: number, y: number) => void;
};

type Props = {
  pieces: readonly (string | null)[];
  fabrics: readonly number[];
  /** Cell size of the small pieces in the tray. */
  cell: number;
  perRow: number;
  width: number;
  /** The piece being dragged (hidden in the tray meanwhile). */
  dragging: number | null;
  /** Pieces that can't go anywhere (shown faded). */
  stuck: ReadonlySet<number>;
  glow: number | null;
  handlers: DragHandlers;
};

/**
 * The pieces waiting to be sewn in. Press and drag one onto the hoop; it is lifted above your finger
 * so you can see where it lands. Used pieces leave an empty slot.
 */
export function Tray({ pieces, fabrics, cell, perRow, width, dragging, stuck, glow, handlers }: Props) {
  const rows: number[][] = [];
  pieces.forEach((_, k) => {
    if (k % perRow === 0) rows.push([]);
    rows[rows.length - 1].push(k);
  });
  const slotW = width / perRow;
  return (
    <View style={{ width, alignSelf: 'center' }}>
      {rows.map((row, ri) => {
        const h = Math.max(2, ...row.map((k) => (pieces[k] ? SHAPE[pieces[k]!].h : 0))) * cell + 16;
        return (
          <View key={ri} style={{ flexDirection: 'row', height: h }}>
            {row.map((k) => (
              <Slot key={k} k={k} id={pieces[k]} fabric={fabrics[k]} cell={cell} w={slotW} h={h} hidden={dragging === k} faded={stuck.has(k)} glow={glow === k} handlers={handlers} />
            ))}
          </View>
        );
      })}
    </View>
  );
}

function Slot({ k, id, fabric, cell, w, h, hidden, faded, glow, handlers }: { k: number; id: string | null; fabric: number; cell: number; w: number; h: number; hidden: boolean; faded: boolean; glow: boolean; handlers: DragHandlers }) {
  // The pan handler is made once; it reads the latest props through this ref.
  const live = useRef({ k, id, handlers });
  useEffect(() => {
    live.current = { k, id, handlers };
  });
  // The callbacks below read `live` only when a finger moves (never while drawing), which is what refs are for.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => !!live.current.id,
      onMoveShouldSetPanResponder: () => !!live.current.id,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: (e: GestureResponderEvent) => {
        live.current.handlers.start(live.current.k, e.nativeEvent.pageX, e.nativeEvent.pageY);
      },
      onPanResponderMove: (e) => live.current.handlers.move(e.nativeEvent.pageX, e.nativeEvent.pageY),
      onPanResponderRelease: (e) => live.current.handlers.end(e.nativeEvent.pageX, e.nativeEvent.pageY),
      onPanResponderTerminate: (e) => live.current.handlers.end(e.nativeEvent.pageX, e.nativeEvent.pageY),
    }),
  );

  return (
    <View
      {...pan.panHandlers}
      accessibilityRole="button"
      accessibilityLabel={id ? `Piece ${k + 1}, drag it onto the hoop` : 'Used'}
      style={{ width: w, height: h, alignItems: 'center', justifyContent: 'center' }}>
      {glow && id && !hidden ? <GlowRing w={SHAPE[id].w * cell + 16} h={SHAPE[id].h * cell + 16} /> : null}
      {id && !hidden ? (
        <Animated.View key={`${id}-${fabric}`} entering={ZoomIn.duration(220)}>
          <PieceView id={id} size={cell} fabric={fabric} faded={faded} />
        </Animated.View>
      ) : (
        <View style={{ width: cell * 1.2, height: cell * 1.2, borderRadius: cell, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.line, opacity: id ? 0 : 1 }} />
      )}
    </View>
  );
}

function GlowRing({ w, h }: { w: number; h: number }) {
  const still = useReducedMotion();
  const p = useSharedValue(0);
  useEffect(() => {
    if (!still) p.value = withRepeat(withTiming(1, { duration: 700 }), -1, true);
  }, [p, still]);
  const a = useAnimatedStyle(() => ({ opacity: 0.4 + p.value * 0.6 }));
  return <Animated.View pointerEvents="none" style={[{ position: 'absolute', width: w, height: h, borderRadius: 14, borderWidth: 3, borderColor: C.glow, backgroundColor: 'rgba(242,181,46,0.15)' }, a]} />;
}

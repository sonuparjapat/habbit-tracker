import { useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { Canvas, createPicture, Picture, Skia, type SkPicture } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import type { Built } from '../engine/paper';
import { beastPicture, cellAt, paperPicture, shelfPicture, stepsPicture, tablePicture, type PaperLook } from './paint';

const empty = () => createPicture(() => {}, Skia.XYWHRect(0, 0, 1, 1));

type Props = {
  built: Built;
  size: number;
  look: PaperLook;
  /** where in its story the paper should be: it folds (or unfolds) its way there */
  target: number;
  start?: number; // where it begins when it first appears
  speed?: number; // steps per second
  loop?: boolean; // folds and unfolds again and again (for the NEW cards and the menu)
  onDone?: () => void; // reached the target
  onStep?: (op: number, forward: boolean) => void; // a step begins (for the sounds)
  onCell?: (x: number, y: number) => void;
  label: string;
};

/** A living sheet of paper. It only redraws while something moves. */
export function PaperView({ built, size, look, target, start = 0, speed = 1.5, loop, onDone, onStep, onCell, label }: Props) {
  const picture = useSharedValue<SkPicture>(empty());
  const at = useRef(start);
  const calls = useRef({ onDone, onStep });
  useEffect(() => {
    calls.current = { onDone, onStep };
  });
  const { paper, holes, dots, spots, creases } = look;
  const room = Math.round(size * 0.3); // the punch and a lifted flap may reach over the edge
  useEffect(() => {
    let raf = 0;
    let last = 0;
    let clock = 0;
    let rest = 0;
    let goal = target;
    let told = !loop && at.current === target;
    let step = -1;
    const pulse = !!spots?.some((s) => s.pulse);
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      clock += dt;
      const from = at.current;
      if (from !== goal) {
        const forward = goal > from;
        const k = forward ? Math.floor(from + 1e-6) : Math.ceil(from - 1e-6) - 1;
        if (k !== step) {
          step = k;
          if (forward || built.ops[k]?.k !== 'punch') calls.current.onStep?.(k, forward);
        }
        if (!forward && built.ops[k]?.k === 'punch') at.current = Math.max(goal, k);
        else at.current = forward ? Math.min(goal, from + dt * speed) : Math.max(goal, from - dt * speed);
      } else if (loop) {
        rest += dt;
        if (rest > 1.1) {
          rest = 0;
          step = -1;
          goal = goal === target ? 0 : target;
        }
      } else if (!told) {
        told = true;
        calls.current.onDone?.();
      }
      // on the way back every hole is already there
      const opening = loop && goal === 0;
      picture.value = paperPicture(built, at.current, size, { paper, holes: opening ? 'all' : holes, dots, spots, creases: creases || opening, clock }, room);
      if (loop || pulse || !told || at.current !== goal) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [built, size, target, speed, loop, paper, holes, dots, spots, creases, room, picture]);
  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityLabel={label}
      onStartShouldSetResponder={() => !!onCell}
      onResponderRelease={(e) => {
        const p = cellAt(e.nativeEvent.locationX, e.nativeEvent.locationY, size, built.n);
        if (p.x >= 0 && p.y >= 0 && p.x < built.n && p.y < built.n) onCell?.(p.x, p.y);
      }}>
      {/* the view around the canvas lets every tap through, also to the buttons next to the paper */}
      <View style={{ position: 'absolute', left: -room, top: -room }} pointerEvents="none">
        <Canvas style={{ width: size + room * 2, height: size + room * 2 }}>
          <Picture picture={picture} />
        </Canvas>
      </View>
    </View>
  );
}

/** A paper that does not move (answers, steps). */
export function PaperStill({ built, size, progress, look }: { built: Built; size: number; progress: number; look: PaperLook }) {
  const { paper, holes, creases } = look;
  const picture = useMemo(() => paperPicture(built, progress, size, { paper, holes, creases }), [built, size, progress, paper, holes, creases]);
  return (
    <Canvas style={{ width: size, height: size }} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
}

/** The steps of a folding, side by side on one canvas. */
export function PaperSteps({ built, size, paper, gap = 4 }: { built: Built; size: number; paper: number; gap?: number }) {
  const picture = useMemo(() => stepsPicture(built, built.ops.map((_, k) => k + 1), size, gap, { paper, holes: 'made' }), [built, size, gap, paper]);
  return (
    <Canvas style={{ width: built.ops.length * (size + gap) - gap, height: size }} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
}

/** One canvas over a whole grid of cards, with a paper or a beast on each. */
export function Shelf({ built, kind, spots, size, width, height }: { built: Built; kind: 'papers' | 'beasts'; spots: { x: number; y: number; on: boolean }[]; size: number; width: number; height: number }) {
  const picture = useMemo(() => shelfPicture(built, kind, spots, size, width, height), [built, kind, spots, size, width, height]);
  return (
    // the view around it lets every tap through to the cards
    <View style={{ position: 'absolute', left: 0, top: 0, width, height }} pointerEvents="none">
      <Canvas style={{ width, height }}>
        <Picture picture={picture} />
      </Canvas>
    </View>
  );
}

/** The table of a world, filling its parent. */
export function Table({ world, width, height }: { world: number; width: number; height: number }) {
  const picture = useMemo(() => tablePicture(world, width, height), [world, width, height]);
  return (
    <Canvas style={{ position: 'absolute', left: 0, top: 0, width, height }} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
}

/** An origami beast. It shakes and flashes each time `hits` goes up. */
export function Beast({ kind, width, height, hits = 0 }: { kind: number; width: number; height: number; hits?: number }) {
  const picture = useSharedValue<SkPicture>(empty());
  const seen = useRef(hits);
  const hurt = useRef(0);
  useEffect(() => {
    if (hits > seen.current) hurt.current = 1;
    seen.current = hits;
  }, [hits]);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    let clock = kind;
    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      clock += dt;
      hurt.current = Math.max(0, hurt.current - dt * 1.6);
      picture.value = beastPicture(kind, width, height, clock, hurt.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [kind, width, height, picture]);
  return (
    <Canvas style={{ width, height }} pointerEvents="none">
      <Picture picture={picture} />
    </Canvas>
  );
}

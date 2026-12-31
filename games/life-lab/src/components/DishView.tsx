import { useEffect, useMemo, useRef } from 'react';
import { View } from 'react-native';
import { Canvas, createPicture, Picture, Skia, type SkPicture } from '@shopify/react-native-skia';
import { useReducedMotion, useSharedValue } from 'react-native-reanimated';
import { fates as fatesOf, type Cell, type Day, type Dish } from '../engine/life';
import { benchPicture, cardsPicture, dishPicture, lifePicture, squareAt, type Card } from './paint';

const empty = () => createPicture(() => {}, Skia.XYWHRect(0, 0, 1, 1));
const NONE: number[] = [];

type Props = {
  dish: Dish;
  size: number;
  world: number;
  skin: number;
  /** every day known so far; the dish grows (or goes back) to day `at` */
  days: Day[];
  at: number;
  speed?: number; // days per second
  faces?: boolean; // do faces and buds tell about tomorrow?
  spots?: number[];
  start?: Cell[];
  chosen?: number[];
  targets?: number[];
  acid?: number[];
  gems?: number[];
  glowing?: number[];
  verdict?: 'win' | 'lose' | null;
  loop?: boolean; // plays all days again and again (menu, cards, album)
  onDay?: (day: number) => void; // a new day has come
  onSquare?: (i: number) => void;
  label: string;
};

/** The living dish. The glass is drawn once; the cells are redrawn about 30 times a second. */
export function DishView({ dish, size, world, skin, days, at, speed = 1.4, faces = true, spots = NONE, start, chosen = NONE, targets = NONE, acid = NONE, gems = NONE, glowing = NONE, verdict = null, loop, onDay, onSquare, label }: Props) {
  const still = useReducedMotion();
  const glass = useMemo(() => dishPicture(dish, world, size), [dish, world, size]);
  const life = useSharedValue<SkPicture>(empty());
  const pos = useRef(0);
  const told = useRef(onDay);
  useEffect(() => {
    told.current = onDay;
  });
  const first = days[0];
  const fates = useMemo(() => days.map((d) => fatesOf(dish, d)), [dish, days]);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    let drawn = 0;
    let clock = 0;
    let rest = 0;
    pos.current = Math.min(pos.current, days.length - 1);
    const tick = (time: number) => {
      raf = requestAnimationFrame(tick);
      const dt = last ? Math.min(0.06, (time - last) / 1000) : 0;
      last = time;
      clock += dt;
      const goal = loop ? days.length - 1 : Math.min(at, days.length - 1);
      const from = pos.current;
      if (from !== goal) {
        const to = goal > from ? Math.min(goal, from + dt * speed) : Math.max(goal, from - dt * speed * 2.5);
        pos.current = to;
        if (goal > from && Math.floor(to) > Math.floor(from)) told.current?.(Math.floor(to));
      } else if (loop) {
        rest += dt;
        if (rest > 1.6) {
          rest = 0;
          pos.current = 0;
        }
      }
      if (time - drawn < 30) return;
      drawn = time;
      const day = Math.floor(pos.current);
      // each day first rests a moment, then changes
      const p = Math.max(0, (pos.current - day - 0.45) / 0.55);
      const next = pos.current > day && p > 0 ? days[day + 1] : null;
      const found = gems.filter((g) => days.some((d, k) => k <= day && d.cells[g] === 1));
      life.value = lifePicture({
        dish, size, skin, now: days[day], next, p, fates: faces ? fates[day] : null, start: start ?? first.cells, spots, chosen, targets, acid, gems, found, glowing,
        verdict: pos.current === goal ? verdict : null, clock: still ? 0.4 : clock,
      });
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [dish, size, skin, days, at, speed, faces, spots, start, chosen, targets, acid, gems, glowing, verdict, loop, still, fates, first, life]);
  return (
    <View
      style={{ width: size, height: size }}
      accessible
      accessibilityLabel={label}
      onStartShouldSetResponder={() => !!onSquare}
      onResponderRelease={(e) => {
        const i = squareAt(dish, size, e.nativeEvent.locationX, e.nativeEvent.locationY);
        if (i >= 0) onSquare?.(i);
      }}>
      {/* the view around the canvas lets every tap through */}
      <View style={{ position: 'absolute', left: 0, top: 0 }} pointerEvents="none">
        <Canvas style={{ width: size, height: size }}>
          <Picture picture={glass} />
          <Picture picture={life} />
        </Canvas>
      </View>
    </View>
  );
}

/** The bench of a lab, filling its parent. */
export function Bench({ world, width, height }: { world: number; width: number; height: number }) {
  const picture = useMemo(() => benchPicture(world, width, height), [world, width, height]);
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width, height }} pointerEvents="none">
      <Canvas style={{ width, height }}>
        <Picture picture={picture} />
      </Canvas>
    </View>
  );
}

/** One canvas over a whole grid of cards. */
export function Cards({ cards, size, width, height }: { cards: Card[]; size: number; width: number; height: number }) {
  const picture = useMemo(() => cardsPicture(cards, size, width, height), [cards, size, width, height]);
  return (
    <View style={{ position: 'absolute', left: 0, top: 0, width, height }} pointerEvents="none">
      <Canvas style={{ width, height }}>
        <Picture picture={picture} />
      </Canvas>
    </View>
  );
}

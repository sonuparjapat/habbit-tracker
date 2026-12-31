import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { THING } from '../pictures';
import { useBoard, useMarble } from '../store';
import { BOARDS } from '../theme';
import { MarbleBall, Thing, Walls, WoodBox } from './MazeBoard';

// a 4×4 maze: the marble's route through the cell centres, and the walls that make the route
const PATH = [
  [0.5, 0.5],
  [2.5, 0.5],
  [2.5, 1.5],
  [0.5, 1.5],
  [0.5, 3.5],
  [3.5, 3.5],
];
// cumulative distance along the route, so the marble rolls at a steady speed
const DIST = PATH.reduce<number[]>((acc, p, i) => (i === 0 ? [0] : [...acc, acc[i - 1] + Math.hypot(p[0] - PATH[i - 1][0], p[1] - PATH[i - 1][1])]), []);
const TOTAL = DIST[DIST.length - 1];
const MAZE = {
  walls: [
    { x1: 0, y1: 1, x2: 2, y2: 1 },
    { x1: 1, y1: 2, x2: 4, y2: 2 },
    { x1: 3, y1: 0, x2: 3, y2: 2 },
    { x1: 1, y1: 3, x2: 3, y2: 3 },
  ],
  keys: [],
};
const NO_KEYS: boolean[] = [];

/**
 * The home screen's live maze: the chosen marble rolls along the route, drops into the cup,
 * and starts again. The board wears the chosen wood. Holds still for reduced motion.
 */
export function DemoMaze({ cell }: { cell: number }) {
  const still = useReducedMotion();
  const board = useBoard();
  const marble = useMarble();
  const p = useSharedValue(still ? 0 : 0);
  useEffect(() => {
    if (still) return;
    p.set(withRepeat(withSequence(withTiming(1, { duration: 4200, easing: Easing.inOut(Easing.quad) }), withTiming(1.12, { duration: 700 }), withTiming(0, { duration: 0 })), -1));
  }, [p, still]);
  const d = cell * 0.62;
  const ball = useAnimatedStyle(() => {
    const t = Math.min(1, p.get());
    const at = t * TOTAL;
    let i = 1;
    while (i < DIST.length - 1 && DIST[i] < at) i++;
    const seg = DIST[i] - DIST[i - 1] || 1;
    const f = Math.max(0, Math.min(1, (at - DIST[i - 1]) / seg));
    const x = PATH[i - 1][0] + (PATH[i][0] - PATH[i - 1][0]) * f;
    const y = PATH[i - 1][1] + (PATH[i][1] - PATH[i - 1][1]) * f;
    const sink = p.get() > 1 ? 1 - (p.get() - 1) / 0.12 : 1; // drops into the cup
    return { transform: [{ translateX: x * cell - d / 2 }, { translateY: y * cell - d / 2 }, { scale: Math.max(0, sink) }] };
  });
  const spin = useAnimatedStyle(() => ({ transform: [{ rotate: `${Math.min(1, p.get()) * TOTAL * 140}deg` }] }));
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ alignSelf: 'center', transform: [{ rotate: '-3deg' }] }}>
      <WoodBox board={board} width={cell * 4} height={cell * 4} frame={13}>
        {/* a hole to avoid, a gem and the goal cup */}
        <Thing art={THING.hole} x={3.45} y={2.55} cell={cell} size={0.74} />
        <Thing art={THING.gem} x={3.5} y={0.5} cell={cell} size={0.8} />
        <Thing art={THING.cup} x={3.5} y={3.5} cell={cell} size={0.95} />
        <Walls level={MAZE} cell={cell} keysTaken={NO_KEYS} wall={(BOARDS[board] ?? BOARDS[0]).wall} />
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, ball]}>
          <MarbleBall size={d} marble={marble} spin={spin} />
        </Animated.View>
      </WoodBox>
    </View>
  );
}

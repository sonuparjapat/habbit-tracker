import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useBoard, useMarble } from '../store';
import { BOARDS, C } from '../theme';
import { MarbleBall } from './MazeBoard';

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
// walls as [x1, y1, x2, y2] in cells
const WALLS = [
  [0, 1, 2, 1],
  [1, 2, 4, 2],
  [3, 0, 3, 2],
  [1, 3, 3, 3],
];

/**
 * The home screen's live maze: the chosen marble rolls along the route, drops into the cup,
 * and starts again. The board wears the chosen wood. Holds still for reduced motion.
 */
export function DemoMaze({ cell }: { cell: number }) {
  const still = useReducedMotion();
  const b = BOARDS[useBoard()] ?? BOARDS[0];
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
    return { transform: [{ translateX: x * cell - d / 2 }, { translateY: y * cell - d / 2 }, { scale: Math.max(0, sink) }, { rotate: `${at * 140}deg` }] };
  });
  const t = Math.max(3, cell * 0.12);
  const cup = cell * 0.7;
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ alignSelf: 'center', padding: 10, borderRadius: 16, backgroundColor: b.frame, boxShadow: `0 5px 0 ${b.frameDark}, 0 12px 22px rgba(50,30,10,0.25)`, transform: [{ rotate: '-3deg' }] }}>
      <View style={{ width: cell * 4, height: cell * 4, backgroundColor: b.floor, borderRadius: 6, overflow: 'hidden' }}>
        {[1, 2, 3].map((y) => (
          <View key={y} style={{ position: 'absolute', left: 0, top: y * cell, width: cell * 4, height: 1, backgroundColor: b.floorLine }} />
        ))}
        {/* a hole to avoid, and the goal cup */}
        <View style={{ position: 'absolute', left: cell * 3.15, top: cell * 2.25, width: cell * 0.6, height: cell * 0.6, borderRadius: cell, backgroundColor: C.hole, borderWidth: 2, borderColor: '#B58E5C' }} />
        <View style={{ position: 'absolute', left: cell * 3.5 - cup / 2, top: cell * 3.5 - cup / 2, width: cup, height: cup, borderRadius: cup, backgroundColor: C.accentDark, borderWidth: 3, borderColor: C.glow }} />
        {WALLS.map(([x1, y1, x2, y2], i) => (
          <View key={i} style={{ position: 'absolute', left: x1 * cell - t / 2, top: y1 * cell - t / 2, width: (x2 - x1) * cell + t, height: (y2 - y1) * cell + t, borderRadius: t / 2, backgroundColor: b.wall, boxShadow: '0 2px 0 rgba(0,0,0,0.25)' }} />
        ))}
        <Animated.View style={[{ position: 'absolute', left: 0, top: 0 }, ball]}>
          <MarbleBall size={d} marble={marble} />
        </Animated.View>
      </View>
    </View>
  );
}

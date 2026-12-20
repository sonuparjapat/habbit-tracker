import { useEffect, useState } from 'react';
import { View } from 'react-native';
import Animated, { useReducedMotion, ZoomIn } from 'react-native-reanimated';
import { useHoop } from '../store';
import { C, HOOPS } from '../theme';
import { Cloth, Patch } from './Patch';

const H = 4;
// the starting quilt: each row has a few patches with gaps to fill
const START = [
  [3, 0, 5, 0, 2],
  [0, 6, 0, 1, 0],
  [4, 0, 0, 7, 3],
  [1, 2, 0, 5, 0],
];
type State = { rows: number[][]; glow: number; n: number };

/** One step: stitch away a glowing row, or fill the next gap (bottom row first). */
function step(s: State): State {
  if (s.glow >= 0) return { rows: s.rows.map((r, i) => (i === s.glow ? r.map(() => 0) : r)), glow: -1, n: s.n + 1 };
  const rows = s.rows.map((r) => [...r]);
  for (let r = H - 1; r >= 0; r--) {
    const c = rows[r].indexOf(0);
    if (c < 0) continue;
    rows[r][c] = 1 + ((r * 3 + c * 5 + s.n) % 8);
    return { rows, glow: rows[r].includes(0) ? -1 : r, n: s.n + 1 };
  }
  return s;
}

/**
 * The home screen's live hoop: patches drop into the gaps one by one; when a row is full it glows,
 * then is stitched away and sewn again. It loops forever (and holds still for reduced motion).
 */
export function DemoHoop({ cell }: { cell: number }) {
  const still = useReducedMotion();
  const h = HOOPS[useHoop()] ?? HOOPS[0];
  const [{ rows, glow }, setS] = useState<State>(() => ({ rows: START.map((r) => [...r]), glow: -1, n: 0 }));
  useEffect(() => {
    if (still) return;
    const id = setInterval(() => setS(step), 520);
    return () => clearInterval(id);
  }, [still]);

  const frame = Math.round(cell * 0.3);
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ alignSelf: 'center', padding: frame, borderRadius: frame * 2.2, backgroundColor: h.wood, boxShadow: `0 5px 0 ${h.woodDark}, 0 12px 22px rgba(70,40,20,0.25), inset 0 0 0 3px rgba(255,255,255,0.2)` }}>
      {rows.map((r, ri) => (
        <View key={ri} style={{ flexDirection: 'row' }}>
          {r.map((v, ci) => (
            <View key={ci}>
              {v > 0 ? (
                <Animated.View entering={still ? undefined : ZoomIn.duration(200)}>
                  <Patch size={cell} fabric={v} button={ri === 1 && ci === 3} />
                </Animated.View>
              ) : (
                <Cloth size={cell} />
              )}
              {glow === ri ? <View style={{ position: 'absolute', left: 1, top: 1, right: 1, bottom: 1, borderRadius: cell * 0.16, backgroundColor: 'rgba(255,250,220,0.5)', borderWidth: 2, borderColor: C.glow }} /> : null}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}

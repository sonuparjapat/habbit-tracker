import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { createPicture, Skia, type SkPicture } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import { DT, PRESS, RELEASE, SLIDE, feed, levelFor, newRun, step, type Level, type Run } from '../engine/run';
import type { Look } from './world';
import { useLook } from '../store';
import { Arena } from './Arena';
import { drawWorld, emit } from './world';

/** The menu's live picture: a runner playing a real track by himself (the test robot's presses), again and again. */
/** An empty stadium straight for the locker room, where the runner hops and slides to show off his outfit. */
const LOCKER: Level = { id: 'locker', n: 1, v: 6.5, obs: [], picks: [], finish: Infinity, script: [], marks: [], world: 2, hard: false, coins: 0, coinPar: 0, news: null };
for (let t = 90; t < 60 * 60 * 20; t += 150) LOCKER.script.push(t, (t / 150) % 3 === 2 ? SLIDE : PRESS, t + 12, RELEASE);

export function DemoRun({ width, height, still = false, locker = false, preview }: { width: number; height: number; still?: boolean; locker?: boolean; preview?: Look | null }) {
  const picture = useSharedValue<SkPicture>(createPicture(() => {}, Skia.XYWHRect(0, 0, 1, 1)));
  const lookKey = useLook();
  const look = useRef({ outfit: 0, trail: 0, skin: 1 });
  useEffect(() => {
    look.current = preview ?? { outfit: Math.floor(lookKey / 100), trail: Math.floor(lookKey / 10) % 10, skin: lookKey % 10 };
  }, [lookKey, preview]);
  useEffect(() => {
    // a track with a bit of everything: hurdles, bars, crates, barrels and birds
    const lv = locker ? LOCKER : levelFor(48);
    let r: Run = newRun(lv, 99);
    let at = { i: 0 };
    let raf = 0;
    let last = 0;
    let acc = 0;
    const k = height / (locker ? 4.0 : 4.6);
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      acc += still ? 0 : dt;
      while (acc >= DT) {
        feed(r, lv.script, at);
        step(r);
        emit(r, r.events, look.current, !locker);
        acc -= DT;
        if ((!locker && r.x > 150) || r.over) {
          r = newRun(lv, 99);
          at = { i: 0 };
        }
      }
      // the view rises with a jump, so the runner never leaves the frame
      picture.value = drawWorld(r, { w: width, h: height, k, camX: r.x - (0.3 * width) / k, groundY: height * (locker ? 0.84 : 0.8) + Math.max(0, r.y) * k * 0.7, lowFx: !locker, shake: 0 }, look.current);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [width, height, still, locker, picture]);
  return (
    <View style={{ width, height, borderRadius: 22, overflow: 'hidden', borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)', boxShadow: '0 8px 0 rgba(0,0,0,0.3), 0 12px 24px rgba(0,0,0,0.35)' }} accessible accessibilityLabel="A runner jumping hurdles and sliding under bars">
      <Arena picture={picture} />
    </View>
  );
}

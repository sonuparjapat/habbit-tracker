import { useEffect, useRef } from 'react';
import { View } from 'react-native';
import { createPicture, Skia, type SkPicture } from '@shopify/react-native-skia';
import { useSharedValue } from 'react-native-reanimated';
import { DT, feed, levelFor, newRun, step, type Level, type Run } from '../engine/run';
import { useSave } from '../store';
import { Arena } from './Arena';
import { drawWorld, emit, type Look } from './world';

/** An empty street for the hero shop, where the hero jumps and slides to show off. */
const SHOW: Level = { id: 'show', n: 1, v: 8, obs: [], picks: [], zones: [], finish: Infinity, script: [], world: 0, boss: false, beast: false, coins: 0, coinPar: 0, orbs: 0, news: null, tw: [] };
for (let i = 1; i < 4000; i++) SHOW.script.push({ z: i * 15, m: (['U', 'L', 'D', 'R', 'U', 'R', 'D', 'L'] as const)[i % 8] });

/** A live picture: the hero runs a real level by themselves (the test robot's moves), again and again. */
export function DemoRun({ width, height, level = 17, from = 0, show, onPlace }: { width: number; height: number; level?: number; from?: number; show?: Look; onPlace?: () => void }) {
  const save = useSave();
  const picture = useSharedValue<SkPicture>(createPicture(() => {}, Skia.XYWHRect(0, 0, 1, 1)));
  const look = useRef<Look>({ hero: 0, trail: 0, skin: 1 });
  useEffect(() => {
    look.current = show ?? { hero: save.hero, trail: save.trail, skin: save.skin };
  }, [show, save.hero, save.trail, save.skin]);
  const isShow = !!show;
  useEffect(() => {
    const lv = isShow ? SHOW : levelFor(level);
    const at = { i: 0 };
    const start = () => {
      const run: Run = newRun(lv, 99);
      at.i = 0;
      while (run.z < from) {
        feed(run, at);
        step(run);
      }
      return run;
    };
    let r = start();
    let raf = 0;
    let last = 0;
    let acc = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
      last = now;
      acc += dt;
      while (acc >= DT) {
        feed(r, at);
        step(r);
        emit(r, r.events, look.current, true, DT);
        acc -= DT;
        if (r.won || r.z > from + 150 + (isShow ? 5e4 : 0)) r = start();
      }
      picture.value = drawWorld(r, { w: width, h: height, lowFx: false, shake: 0 }, look.current);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [width, height, level, from, isShow, picture]);
  return (
    <View
      onLayout={onPlace}
      style={{ width, height, borderRadius: 22, overflow: 'hidden', borderWidth: 3, borderColor: 'rgba(255,255,255,0.85)', boxShadow: '0 8px 0 rgba(0,0,0,0.3), 0 12px 24px rgba(0,0,0,0.35)' }}
      accessible
      accessibilityLabel="The hero running through the ruins">
      <Arena picture={picture} />
    </View>
  );
}

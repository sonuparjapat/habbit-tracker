import { useEffect, useMemo, useState } from 'react';
import { replay, type Run } from '../engine/echo';
import { loadLevel } from '../engine/levels';
import { Board } from './Board';

/**
 * A room that plays itself (level 3's real solution): the hero walks to a plate, rewinds, and its echo holds the
 * plate open while the hero walks through the door to the star. Then it starts again. Shown on the home screen
 * and in the hero lab, so players see how the game works (and their chosen look) at a glance.
 */
export function DemoBoard({ width, symbols }: { width: number; symbols: boolean }) {
  const demo = useMemo(() => {
    const { data, level } = loadLevel(3);
    const runs: Run[] = [];
    for (const moves of data.sol) {
      const r = replay(level, runs, moves);
      if (!r) break;
      runs.push(r);
    }
    // how many ticks each loop is shown for: earlier loops until their moves end, the last until it reaches the star
    const ends = runs.map((r, k) => (k === runs.length - 1 ? Math.max(1, r.indexOf(level.exit)) : Math.max(1, data.sol[k].length)));
    return { level, runs, ends };
  }, []);
  const [step, setStep] = useState({ k: 0, t: 0 });

  useEffect(() => {
    const { k, t } = step;
    const end = demo.ends[k] ?? 0;
    const last = k >= demo.runs.length - 1;
    const id = setTimeout(
      () => setStep(t < end ? { k, t: t + 1 } : last ? { k: 0, t: 0 } : { k: k + 1, t: 0 }),
      t < end ? (t === 0 ? 700 : 420) : last ? 1600 : 700,
    );
    return () => clearTimeout(id);
  }, [step, demo]);

  if (!demo.runs.length) return null;
  const run = demo.runs[step.k];
  return <Board level={demo.level} ghosts={demo.runs.slice(0, step.k)} t={step.t} runner={run[Math.min(step.t, run.length - 1)]} hintRun={null} symbols={symbols} width={width} />;
}

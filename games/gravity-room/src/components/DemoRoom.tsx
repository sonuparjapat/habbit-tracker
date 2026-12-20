import { useEffect, useMemo, useState } from 'react';
import { levelInfo, solve, turnRoom, type State } from '../engine/room';
import { ROLL_MS_PER_CELL, Room, TURN_MS } from './Room';

/**
 * A room that plays itself: it turns, the marble rolls and drops into the hole, then it starts again.
 * Shown on the home screen and in the marble jar, so players see the game (and their marble) moving.
 */
export function DemoRoom({ width, marble, look, bold }: { width: number; marble: number; look: number; bold: boolean }) {
  const demo = useMemo(() => {
    const info = levelInfo(3);
    return { info, path: solve(info.room, info.start) ?? [] };
  }, []);
  const [round, setRound] = useState(0); // a new round remounts the room, so it starts upright again
  const [step, setStep] = useState(0);
  const [view, setView] = useState<{ state: State; turns: number; roll: number; outcome: 'ok' | 'win' | 'dead'; bump: number }>({ state: demo.info.start, turns: 0, roll: 0, outcome: 'ok', bump: 0 });

  useEffect(() => {
    const done = step >= demo.path.length;
    const id = setTimeout(
      () => {
        if (done) {
          setRound((r) => r + 1);
          setStep(0);
          setView({ state: demo.info.start, turns: 0, roll: 0, outcome: 'ok', bump: 0 });
          return;
        }
        const t = demo.path[step];
        setView((v) => {
          const r = turnRoom(demo.info.room, v.state, t);
          return { state: r.state, turns: v.turns + t, roll: r.ballPath.length - 1, outcome: r.outcome, bump: v.bump };
        });
        setStep(step + 1);
      },
      done ? 1800 : step === 0 ? 1100 : 1250,
    );
    return () => clearTimeout(id);
  }, [step, demo]);

  // the little squash when the marble lands
  useEffect(() => {
    if (!view.roll) return;
    const id = setTimeout(() => setView((v) => ({ ...v, bump: v.bump + 1 })), TURN_MS + Math.max(140, view.roll * ROLL_MS_PER_CELL));
    return () => clearTimeout(id);
  }, [view.turns, view.roll]);

  return <Room key={round} room={demo.info.room} turns={view.turns} ball={view.state.ball} crates={view.state.crates} rollCells={view.roll} outcome={view.outcome} width={width} bold={bold} marble={marble} look={look} bump={view.bump} />;
}

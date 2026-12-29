import { useMemo } from 'react';
import { levelFor } from '../engine/levels';
import { PaperView } from './PaperView';

/** A sheet that folds, gets punched and opens again, forever (menu and paper shelf). */
export function DemoPaper({ size, paper, level }: { size: number; paper: number; level: number }) {
  const built = useMemo(() => {
    const rounds = levelFor(level).rounds;
    return rounds.reduce((a, b) => (b.paper.holes.length > a.paper.holes.length ? b : a)).paper;
  }, [level]);
  return <PaperView built={built} size={size} look={{ paper, holes: 'made' }} target={built.ops.length} speed={1.2} loop label="A paper folds, gets punched and opens again" />;
}

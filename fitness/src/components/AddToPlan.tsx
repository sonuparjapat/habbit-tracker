/** "Add to my plan": choose a weekday, and the exercises go there. */
import { useState } from 'react';
import { Text } from 'react-native';
import { DAY_NAMES, type Item, type PlanDay } from '../engine/myplan';
import { getSave, setDay, useSave } from '../store';
import { C } from '../theme';
import { moveOf } from '../trainer/library';
import { Btn, Card, Chip, Icon, Row, T, Wrap } from './ui';

export function AddToPlan({ items, name }: { items: Item[]; name: string }) {
  const s = useSave();
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState<string | null>(null);
  const add = (d: number) => {
    const day = getSave().my?.days[d], fresh = items.filter((x) => !day?.items.some((y) => y.id === x.id));
    const soft = items.every((x) => ['yoga', 'stretch'].includes(moveOf(x.id).section));
    const next: PlanDay = day ? { ...day, items: [...day.items, ...fresh] } : { name, kind: soft ? 'soft' : 'strength', items };
    if (fresh.length) setDay(d, next);
    setAdded(fresh.length ? `Added to ${DAY_NAMES[d]}` : `Already in ${DAY_NAMES[d]}`);
    setOpen(false);
  };
  if (!open)
    return (
      <>
        <Btn quiet title="Add to my plan" icon="calendar-plus" onPress={() => { setOpen(true); setAdded(null); }} />
        {added ? <Row style={{ justifyContent: 'center' }}><Icon name="check-circle" color={C.good} /><Text accessibilityLiveRegion="polite" style={T.h3}>{added}</Text></Row> : null}
      </>
    );
  return (
    <Card>
      <Text style={T.h3}>On which day?</Text>
      <Wrap>{DAY_NAMES.map((n, d) => <Chip key={n} text={n.slice(0, 3)} icon={s.my?.days[d] ? 'dumbbell' : undefined} on={false} onPress={() => add(d)} />)}</Wrap>
      <Text style={T.small}>{s.my ? 'Days with a dumbbell already have a workout.' : 'You have no plan yet. This starts one that is all your own.'}</Text>
      <Btn quiet title="Not now" onPress={() => setOpen(false)} />
    </Card>
  );
}

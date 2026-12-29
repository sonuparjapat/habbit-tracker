/** My plan: build it from a goal, follow it, and change every part of it. */
import { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { MoveFinder } from '../components/MoveFinder';
import { MUSCLE } from '../components/parts';
import { Thumb } from '../components/TrainerView';
import { Btn, Card, Chip, Choice, Icon, IconBtn, Page, Row, T, Tap, Wrap } from '../components/ui';
import { dayKey } from '../engine/progress';
import { amount, byClock, checkPlan, DAY_NAMES, dayMinutes, GOALS, isEasyWeek, makePlan, myWorkout, SPREAD, thisWeek, WEEKS, weekOf, weekState, type Goal, type Item, type PlanDay } from '../engine/myplan';
import { canDo, isOneSided, LEVELS, TOOLS, type Level } from '../engine/workouts';
import type { Go } from '../nav';
import { getSave, setDay, setMy, update, useSave } from '../store';
import { C, FONT, KIND } from '../theme';
import { MOVES, moveOf } from '../trainer/library';

const LETTER = 'MTWTFSS';
/** The questions that make a plan: goal, days, time, equipment, level. */
export function BuildScreen({ go, back }: { go: Go; back: () => void }) {
  const s = useSave(), old = s.my;
  const [goal, setGoal] = useState<Goal>(old?.goal ?? 'fit');
  const [days, setDays] = useState<number[]>(() => { const d = Object.keys(old?.days ?? {}).map(Number); return d.length > 1 && d.length < 7 ? d : SPREAD[3]; });
  const [min, setMin] = useState(old?.minutes ?? 30);
  const [sure, setSure] = useState(false);
  const flip = (d: number) => setDays(days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort((a, b) => a - b));
  const ok = days.length >= 2 && days.length <= 6;
  const make = () => {
    // making it again with the same answers brings other exercises
    update({ goal: days.length });
    setMy(makePlan(goal, days, min, s.tools, s.level, dayKey(), old ? old.variant + 1 : 0));
    back();
    if (!old) go({ name: 'my' });
  };
  return (
    <Page title="Build my plan" onBack={back}>
      <Text style={T.h2}>What do you want?</Text>
      {GOALS.map((g) => <Choice key={g.id} title={g.name} sub={g.sub} icon={g.icon} on={goal === g.id} onPress={() => setGoal(g.id)} />)}
      <Text style={T.h2}>Which days?</Text>
      <Row style={{ justifyContent: 'space-between', gap: 4 }}>
        {DAY_NAMES.map((n, d) => (
          <Tap key={n} label={n} on={days.includes(d)} onPress={() => flip(d)} style={[st.day, days.includes(d) && { backgroundColor: C.accent }]}>
            <Text style={[T.h3, days.includes(d) && { color: C.dark }]}>{LETTER[d]}</Text>
          </Tap>
        ))}
      </Row>
      <Text style={[T.small, !ok && { color: C.gold }]}>{ok ? `${days.length} days a week. Three is a great start, and rest days are part of the plan.` : days.length > 6 ? 'Keep at least one rest day.' : 'Choose at least two days: every muscle needs training twice a week.'}</Text>
      <Text style={T.h2}>How long each day?</Text>
      <Wrap>{[20, 30, 45, 60].map((n) => <Chip key={n} text={`${n} min`} on={min === n} onPress={() => setMin(n)} />)}</Wrap>
      <Text style={T.h2}>With what?</Text>
      <Wrap>{TOOLS.map((t) => <Chip key={t.id} text={t.name} on={s.tools === t.id} onPress={() => update({ tools: t.id })} />)}</Wrap>
      <Text style={T.h2}>Your level</Text>
      <Wrap>{LEVELS.map((l, i) => <Chip key={l} text={l} on={s.level === i + 1} onPress={() => update({ level: (i + 1) as Level })} />)}</Wrap>
      {sure ? (
        <Card style={{ borderColor: C.gold, borderWidth: 2 }}>
          <Text style={[T.body, { color: C.ink }]}>This replaces your plan and the changes you made in it. Your finished workouts stay.</Text>
          <Btn title="Yes, make a new plan" onPress={make} />
          <Btn quiet title="Keep my plan" onPress={back} />
        </Card>
      ) : (
        <Btn title="Make my plan" icon="target" disabled={!ok} onPress={() => (old ? setSure(true) : make())} />
      )}
      <Text style={T.small}>Built on the advice of the World Health Organization and the American College of Sports Medicine: every big muscle at least twice a week, two to three sets, and a little more over time. Results depend on many things, so no plan can promise one.</Text>
    </Page>
  );
}

/** My week: what is planned, what is done, and is it a good plan? */
export function MyScreen({ go, back }: { go: Go; back: () => void }) {
  const s = useSave(), my = s.my, today = dayKey();
  if (!my) return <Page title="My plan" onBack={back}><Text style={T.body}>You have no plan yet.</Text><Btn title="Build my plan" icon="target" onPress={() => go({ name: 'build' })} /></Page>;
  const goal = GOALS.find((g) => g.id === my.goal)!, week = weekOf(my, today), state = weekState(my, s.log, today);
  const mins = Object.values(my.days).reduce((a, d) => a + (d ? dayMinutes(d, my.goal, s.level) : 0), 0);
  const check = checkPlan(my), weak = check.filter((c) => c.days < 2), top = Math.max(10, ...check.map((c) => c.sets));
  return (
    <Page title="My plan" onBack={back} right={<IconBtn icon="calendar-edit" label="Build a new plan" onPress={() => go({ name: 'build' })} />}>
      <Card>
        <Row>
          <Icon name={goal.icon} size={34} color={C.accent} />
          <View style={{ flex: 1 }}>
            <Text style={T.h2}>{goal.name}</Text>
            <Text style={T.small}>{week > WEEKS ? `Week ${week}. Twelve weeks done! Time for a new plan?` : isEasyWeek(week) ? `Week ${week} of ${WEEKS}: a lighter week, so your body catches up` : `Week ${week} of ${WEEKS}: a little more every week`}</Text>
          </View>
        </Row>
        <View style={{ flexDirection: 'row', gap: 3 }}>{Array.from({ length: WEEKS }, (_, i) => <View key={i} style={{ flex: 1, height: isEasyWeek(i + 1) ? 7 : 12, alignSelf: 'flex-end', borderRadius: 3, backgroundColor: i + 1 < week ? C.good : i + 1 === week ? C.accent : 'rgba(255,255,255,0.15)' }} />)}</View>
      </Card>
      {DAY_NAMES.map((n, d) => {
        const day = my.days[d], done = state.done.has(d), late = state.missed.includes(d), next = state.due === d;
        return (
          <Tap key={n} label={`${n}, ${day ? `${day.name}${done ? ', done' : late ? ', still open' : ''}` : 'rest day'}`} onPress={() => go({ name: 'day', d })} style={[st.row, !day && { backgroundColor: 'transparent' }, next && { borderColor: C.accent, borderWidth: 2 }]}>
            <Text style={[T.h3, { width: 44, color: day ? C.ink : C.soft }]}>{n.slice(0, 3)}</Text>
            <View style={{ flex: 1 }}>
              <Text style={[T.h3, !day && { color: C.soft }]}>{day ? day.name : 'Rest day'}</Text>
              <Text style={T.small}>{day ? `${day.items.length} exercises, ${dayMinutes(day, my.goal, s.level)} min${late && !next ? '. Still open' : ''}` : 'Tap to add a workout'}</Text>
            </View>
            {done ? <Icon name="check-circle" color={C.good} /> : <Icon name={day ? 'chevron-right' : 'plus'} color={C.soft} />}
          </Tap>
        );
      })}
      {state.missed.length ? <Text style={T.small}>Missed a day? Do it on any day of this week. It still counts.</Text> : null}
      <Card>
        <Text style={T.h2}>Is it a good week?</Text>
        <Row><Icon name={mins >= 150 ? 'check-circle' : 'information-outline'} color={mins >= 150 ? C.good : C.gold} /><Text style={[T.body, { flex: 1 }]}>{mins} minutes planned. {mins >= 150 ? 'That covers the 150 active minutes a week that health experts advise.' : `Experts advise 150 active minutes a week: brisk walks can fill the other ${150 - mins}.`}</Text></Row>
        {my.goal === 'flex' ? null : (
          <>
            <Row><Icon name={weak.length ? 'information-outline' : 'check-circle'} color={weak.length ? C.gold : C.good} /><Text style={[T.body, { flex: 1 }]}>{weak.length ? `Only once a week or less: ${weak.map((c) => MUSCLE[c.m].toLowerCase()).join(', ')}. Add an exercise for them on one more day.` : 'Every big muscle is trained at least twice.'}</Text></Row>
            <Text style={T.small}>Weekly sets that use each muscle:</Text>
            {check.map((c) => (
              <Row key={c.m} style={{ gap: 8 }}>
                <Text style={[T.small, { width: 74 }]}>{MUSCLE[c.m]}</Text>
                <View style={{ flex: 1, height: 9, borderRadius: 5, backgroundColor: 'rgba(255,255,255,0.1)' }}><View style={{ width: `${(c.sets / top) * 100}%`, height: 9, borderRadius: 5, backgroundColor: c.days < 2 ? C.gold : C.good }} /></View>
                <Text style={[T.small, { width: 54, textAlign: 'right' }]}>{c.sets} sets</Text>
              </Row>
            ))}
          </>
        )}
      </Card>
      <Card style={{ flexDirection: 'row', alignItems: 'center' }}><Icon name="food-apple" size={28} color={C.good} /><Text style={[T.body, { flex: 1 }]}>{goal.food}</Text></Card>
    </Page>
  );
}

const amountText = (x: Item) => `${x.sets} × ${x.n}${byClock(x.id) ? ' sec' : ''}${isOneSided(moveOf(x.id)) ? ', each side' : ''}`;
/** One day of my plan: everything can be changed here. */
export function DayScreen({ d, go, back }: { d: number; go: Go; back: () => void }) {
  const s = useSave(), my = s.my, day = my?.days[d], today = dayKey(), week = my ? weekOf(my, today) : 1;
  const [open, setOpen] = useState<string | null>(null);
  const [moving, setMoving] = useState(false);
  if (!my || !day)
    return (
      <Page title={DAY_NAMES[d]} onBack={back}>
        <Text style={T.body}>This is a rest day. Muscles grow while you rest, so keep at least one or two.</Text>
        <Btn title="Add exercises" icon="plus" onPress={() => go({ name: 'pick', d })} />
        <Btn quiet title="Let the app make one" icon="dice-multiple" onPress={() => go({ name: 'maker' })} />
      </Page>
    );
  const save = (items: Item[]) => setDay(d, { ...day, items });
  const change = (id: string, patch: Partial<Item>) => save(day.items.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const shiftBy = (i: number, by: number) => {
    const list = [...day.items];
    [list[i], list[i + by]] = [list[i + by], list[i]];
    save(list);
  };
  /** Another exercise for the same main muscle, that fits the equipment. */
  const swap = (x: Item) => {
    const m = moveOf(x.id), list = MOVES.filter((y) => y.muscles[0] === m.muscles[0] && canDo(y, my.tools) && y.level <= Math.max(s.level, m.level) && (y.section === 'yoga' || y.section === 'stretch') === (m.section === 'yoga' || m.section === 'stretch') && (y.id === m.id || !day.items.some((z) => z.id === y.id)));
    const next = list[(list.indexOf(m) + 1) % list.length];
    if (!next || next.id === x.id) return;
    save(day.items.map((y) => (y === x ? { id: next.id, sets: x.sets, n: amount(next.id, my.goal, s.level, day.kind) } : y)));
    setOpen(next.id);
  };
  const moveTo = (to: number) => {
    const other = getSave().my?.days[to];
    setDay(to, day);
    setDay(d, other ?? null);
    back();
  };
  const w = myWorkout(my, d, week, s.level);
  return (
    <Page title={DAY_NAMES[d]} onBack={back}>
      <View style={st.name}>
        <TextInput value={day.name} maxLength={24} onChangeText={(name) => setDay(d, { ...day, name })} accessibilityLabel="Name of this workout" style={st.input} />
        <Icon name="pencil" size={20} color={C.soft} />
      </View>
      {w ? <Btn title={`Start, ${dayMinutes(day, my.goal, s.level)} min`} icon="play" from={KIND[w.section].from} to={KIND[w.section].to} onPress={() => go({ name: 'player', workout: w })} /> : <Text style={T.body}>No exercises yet. Add the first one.</Text>}
      {day.items.length ? <Text style={T.small}>Tap an exercise to change it. Warm-up and cool-down are added for you, and the numbers grow a little every week.</Text> : null}
      {day.items.map((x, i) => {
        const m = moveOf(x.id), on = open === x.id, now = thisWeek(x, week, my.extra), step = byClock(x.id) ? 5 : m.sides ? 2 : 1;
        return (
          <View key={x.id} style={[st.item, on && { borderColor: C.accent }]}>
            <Tap label={`${m.name}, ${amountText(x)}`} on={on} onPress={() => setOpen(on ? null : x.id)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Thumb id={x.id} trainer={s.trainer} size={60} />
              <View style={{ flex: 1 }}>
                <Text style={T.h3}>{m.name}</Text>
                <Text style={T.small}>{amountText(x)}{now.n !== x.n || now.sets !== x.sets ? `. This week: ${now.sets} × ${now.n}` : ''}</Text>
              </View>
              <Icon name={on ? 'chevron-up' : 'chevron-down'} color={C.soft} />
            </Tap>
            {on ? (
              <>
                <Stepper name="Sets" value={x.sets} onBy={(by) => change(x.id, { sets: Math.max(1, Math.min(6, x.sets + by)) })} />
                <Stepper name={byClock(x.id) ? 'Seconds' : 'Repetitions'} value={x.n} onBy={(by) => change(x.id, { n: Math.max(step === 5 ? 10 : 2, Math.min(step === 5 ? 90 : 40, x.n + by * step)) })} />
                <Row style={{ justifyContent: 'space-between' }}>
                  <IconBtn icon="arrow-up" label="Earlier" disabled={i === 0} onPress={() => shiftBy(i, -1)} />
                  <IconBtn icon="arrow-down" label="Later" disabled={i === day.items.length - 1} onPress={() => shiftBy(i, 1)} />
                  <IconBtn icon="swap-horizontal" label="Swap for a similar exercise" onPress={() => swap(x)} />
                  <IconBtn icon="information-outline" label="Show me how" onPress={() => go({ name: 'move', id: x.id })} />
                  <IconBtn icon="delete-outline" label="Remove" color={C.accent} onPress={() => save(day.items.filter((y) => y !== x))} />
                </Row>
              </>
            ) : null}
          </View>
        );
      })}
      <Btn quiet title="Add exercises" icon="plus" onPress={() => go({ name: 'pick', d })} />
      {moving ? (
        <Card>
          <Text style={T.h3}>Move to which day?</Text>
          <Wrap>{DAY_NAMES.map((n, to) => (to === d ? null : <Chip key={n} text={n.slice(0, 3)} on={false} icon={my.days[to] ? 'swap-horizontal' : undefined} onPress={() => moveTo(to)} />))}</Wrap>
          <Text style={T.small}>Days with arrows change places with this one.</Text>
        </Card>
      ) : (
        <Row>
          <View style={{ flex: 1 }}><Btn quiet title="Move day" onPress={() => setMoving(true)} /></View>
          <View style={{ flex: 1 }}><Btn quiet title="Make it rest" onPress={() => { setDay(d, null); back(); }} /></View>
        </Row>
      )}
    </Page>
  );
}
const Stepper = ({ name, value, onBy }: { name: string; value: number; onBy: (by: number) => void }) => (
  <Row>
    <Text style={[T.body, { flex: 1 }]}>{name}</Text>
    <IconBtn icon="minus" label={`Fewer ${name.toLowerCase()}`} onPress={() => onBy(-1)} />
    <Text style={[T.h2, { minWidth: 44, textAlign: 'center' }]}>{value}</Text>
    <IconBtn icon="plus" label={`More ${name.toLowerCase()}`} onPress={() => onBy(1)} />
  </Row>
);

/** Choose exercises for one day: a tap adds it, another tap takes it out. */
export function PickScreen({ d, back }: { d: number; back: () => void }) {
  const s = useSave(), day = s.my?.days[d], chosen = day?.items.map((x) => x.id) ?? [];
  const flip = (id: string) => {
    const goal = s.my?.goal ?? 'fit', now: PlanDay = day ?? { name: 'My workout', kind: 'strength', items: [] };
    setDay(d, { ...now, items: chosen.includes(id) ? now.items.filter((x) => x.id !== id) : [...now.items, { id, sets: now.kind === 'soft' ? 1 : 3, n: amount(id, goal, s.level, now.kind) }] });
  };
  return (
    <Page title={`Add to ${DAY_NAMES[d]}`} onBack={back}>
      <Btn title={chosen.length ? `Done, ${chosen.length} chosen` : 'Done'} icon="check-bold" onPress={back} />
      <MoveFinder onMove={flip} chosen={chosen} />
    </Page>
  );
}
const st = StyleSheet.create({
  day: { flex: 1, maxWidth: 52, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 62, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: C.line, backgroundColor: C.card },
  item: { backgroundColor: C.card, borderRadius: 22, borderWidth: 1, borderColor: C.line, padding: 10, gap: 10 },
  name: { flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: C.card, borderRadius: 18, paddingHorizontal: 14 },
  input: { flex: 1, height: 52, fontFamily: FONT.bold, fontSize: 19, color: C.ink },
});

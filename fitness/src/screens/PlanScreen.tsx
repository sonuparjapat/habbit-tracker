import { useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { AddToPlan } from '../components/AddToPlan';
import { MoveRow, MUSCLE, StepList } from '../components/parts';
import { TrainerView } from '../components/TrainerView';
import { Btn, Card, Chip, Icon, IconBtn, Page, Row, T, Tap, Wrap } from '../components/ui';
import { amount, itemsOf } from '../engine/myplan';
import { dayKind, FOCUS, makeWorkout, minutesOf, musclesOf, newOn, planDay, PLAN_DAYS, planOf, TOOLS, type Focus, type Workout } from '../engine/workouts';
import type { Go } from '../nav';
import { nextDay, setKg, startPlan, toggleLike, update, useSave } from '../store';
import { C, FONT, KIND } from '../theme';
import { moveOf } from '../trainer/library';

/** One 30-day plan: the path of days. */
export function PlanScreen({ id, go, back }: { id: string; go: Go; back: () => void }) {
  const s = useSave(), p = planOf(id), k = KIND[p.section], mine = s.plan?.id === id ? s.plan : null, now = mine ? nextDay(mine) : 1;
  const [sure, setSure] = useState(false);
  const open = (day: number) => go({ name: 'workout', workout: planDay(p, day, s.level), day: mine ? { id, day } : undefined });
  return (
    <Page title={p.name} onBack={back}>
      <Text style={T.body}>{p.why}</Text>
      <Row><Icon name={k.icon} color={k.from} /><Text style={T.h3}>{TOOLS.find((t) => t.id === p.tools)!.name}</Text></Row>
      {mine ? (
        <Btn title={mine.done.length >= PLAN_DAYS ? 'Finished! Start it again' : `Day ${now}, ${minutesOf(planDay(p, now, s.level))} min`} icon="play" from={k.from} to={k.to} onPress={() => (mine.done.length >= PLAN_DAYS ? startPlan(id) : open(now))} />
      ) : sure ? (
        <Card>
          <Text style={T.body}>You are in the middle of “{planOf(s.plan!.id).name}”. Starting this plan ends that one. Your finished workouts stay.</Text>
          <Btn title="Yes, switch" from={k.from} to={k.to} onPress={() => { startPlan(id); setSure(false); }} />
          <Btn quiet title="Keep my plan" onPress={() => setSure(false)} />
        </Card>
      ) : (
        <Btn title="Start this plan" icon="flag-checkered" from={k.from} to={k.to} onPress={() => (s.plan && s.plan.done.length > 0 && s.plan.done.length < PLAN_DAYS ? setSure(true) : startPlan(id))} />
      )}
      {[0, 1, 2].map((block) => (
        <Card key={block}>
          <Row style={{ justifyContent: 'space-between' }}>
            <Text style={T.h3}>{['Begin', 'Build', 'Shine'][block]}</Text>
            <Text style={T.small}>Days {block * 10 + 1} to {block * 10 + 10}</Text>
          </Row>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, justifyContent: 'center' }}>
            {Array.from({ length: 10 }, (_, i) => block * 10 + i + 1).map((d) => {
              const kind = dayKind(p, d), done = !!mine?.done.includes(d), next = !!mine && d === now && !done;
              return (
                <Tap key={d} onPress={() => open(d)} label={`Day ${d}${done ? ', done' : ''}${kind === 'normal' ? '' : `, ${kind}`}`} style={[st.day, kind === 'challenge' && { borderColor: C.gold }, done && { backgroundColor: k.from, borderColor: k.from }, next && { borderColor: C.ink, borderWidth: 3 }]}>
                  {done ? <Icon name="check-bold" size={22} color={C.dark} /> : kind === 'challenge' ? <Icon name="trophy" size={22} color={C.gold} /> : kind === 'recovery' ? <Icon name="leaf" size={20} color={C.good} /> : <Text style={T.h3}>{d}</Text>}
                </Tap>
              );
            })}
          </View>
        </Card>
      ))}
      <Row style={{ flexWrap: 'wrap', gap: 16 }}>
        <Row style={{ gap: 5 }}><Icon name="trophy" size={18} color={C.gold} /><Text style={T.small}>Challenge day</Text></Row>
        <Row style={{ gap: 5 }}><Icon name="leaf" size={18} color={C.good} /><Text style={T.small}>Easy recovery day</Text></Row>
      </Row>
      <Text style={T.h2}>You will learn</Text>
      {Array.from({ length: PLAN_DAYS }, (_, i) => ({ d: i + 1, m: newOn(p, i + 1) })).filter((x) => x.m).map((x) => (
        <MoveRow key={x.d} m={x.m!} note={`New on day ${x.d}`} onPress={() => go({ name: 'move', id: x.m!.id })} />
      ))}
    </Page>
  );
}

/** Look at a workout before starting it. */
export function WorkoutScreen({ workout: w, day, go, back }: { workout: Workout; day?: { id: string; day: number }; go: Go; back: () => void }) {
  const s = useSave(), k = KIND[w.section], { width } = useWindowDimensions(), W = Math.min(width, 720) - 32;
  const hero = moveOf(w.steps[Math.floor(w.steps.length / 2)].id);
  return (
    <Page title={w.name} onBack={back}>
      <View style={{ borderRadius: 28, overflow: 'hidden' }}><TrainerView move={hero} trainer={s.trainer} width={W} height={Math.min(250, W * 0.62)} room={w.section} /></View>
      <Text style={T.body}>{w.sub}</Text>
      <Row style={{ justifyContent: 'space-between' }}>
        <Fact big={`${minutesOf(w)}`} text="minutes" />
        <Fact big={`${new Set(w.steps.map((x) => x.id)).size}`} text="exercises" />
        <Fact big={`${musclesOf(w).length}`} text="muscle groups" />
      </Row>
      <Btn title="Start" icon="play" from={k.from} to={k.to} onPress={() => go({ name: 'player', workout: w, day })} />
      <Text style={T.small}>Trains: {musclesOf(w).map((m) => MUSCLE[m].toLowerCase()).join(', ')}</Text>
      {w.level === 3 && w.section === 'gym' ? <Text style={[T.small, { color: C.gold }]}>Start with a light weight and learn the movement first. Ask someone to help with heavy lifts.</Text> : null}
      <StepList steps={w.steps} onMove={(id) => go({ name: 'move', id })} />
      {w.id.startsWith('mine-') ? null : <AddToPlan key={w.id} name={w.name.slice(0, 24)} items={itemsOf(w, s.my?.goal ?? 'fit', s.level).filter((x) => !WARM_IDS.includes(x.id))} />}
    </Page>
  );
}
const Fact = ({ big, text }: { big: string; text: string }) => (
  <View style={{ flex: 1, alignItems: 'center', backgroundColor: C.card, borderRadius: 20, paddingVertical: 10 }}>
    <Text style={T.h1}>{big}</Text>
    <Text style={T.small}>{text}</Text>
  </View>
);

/** One exercise: turn the trainer, slow them down, read the steps. */
export function MoveScreen({ id, back }: { id: string; back: () => void }) {
  const s = useSave(), m = moveOf(id), k = KIND[m.section], { width, height } = useWindowDimensions(), W = Math.min(width, 720) - 32, liked = s.liked.includes(id);
  const [slow, setSlow] = useState(false);
  const [playing, setPlaying] = useState(true);
  return (
    <Page title={m.name} onBack={back} right={<IconBtn icon={liked ? 'heart' : 'heart-outline'} color={liked ? C.accent : C.ink} label={liked ? 'Remove from favourites' : 'Add to favourites'} onPress={() => toggleLike(id)} />}>
      <View style={{ borderRadius: 28, overflow: 'hidden' }}>
        <TrainerView move={m} trainer={s.trainer} width={W} height={Math.min(W, Math.round(height * 0.44))} room={m.section} speed={slow ? 0.45 : 1} playing={playing} turnable />
      </View>
      <Row style={{ justifyContent: 'center' }}>
        <Chip text={playing ? 'Pause' : 'Play'} icon={playing ? 'pause' : 'play'} on={!playing} onPress={() => setPlaying(!playing)} />
        <Chip text="Slow" icon="speedometer-slow" on={slow} onPress={() => setSlow(!slow)} />
        <Row style={{ gap: 5 }}><Icon name="gesture-swipe-horizontal" size={20} color={C.soft} /><Text style={T.small}>Drag to turn</Text></Row>
      </Row>
      <Card>
        {m.how.map((x, i) => (
          <Row key={i} style={{ alignItems: 'flex-start' }}>
            <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: k.from, alignItems: 'center', justifyContent: 'center' }}><Text style={{ fontFamily: FONT.black, fontSize: 16, color: C.dark }}>{i + 1}</Text></View>
            <Text style={[T.body, { flex: 1, color: C.ink, marginTop: 3 }]}>{x}</Text>
          </Row>
        ))}
      </Card>
      <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Icon name="alert-circle" size={28} color={C.gold} />
        <View style={{ flex: 1 }}><Text style={T.h3}>Common mistake</Text><Text style={T.body}>{m.avoid}</Text></View>
      </Card>
      {m.gear?.hold ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
          <View style={{ flex: 1 }}><Text style={T.h3}>My weight</Text><Text style={T.small}>Saved for next time</Text></View>
          <IconBtn icon="minus" label="Less weight" onPress={() => setKg(id, (s.kg[id] ?? 0) - 1)} />
          <Text style={[T.h2, { minWidth: 70, textAlign: 'center' }]}>{s.kg[id] ?? 0} kg</Text>
          <IconBtn icon="plus" label="More weight" onPress={() => setKg(id, (s.kg[id] ?? 0) + 1)} />
        </Card>
      ) : null}
      <AddToPlan name="My workout" items={[{ id, sets: m.section === 'yoga' || m.section === 'stretch' ? 1 : 3, n: amount(id, s.my?.goal ?? 'fit', s.level) }]} />
      <Text style={T.h3}>Works on</Text>
      <Wrap>{m.muscles.map((x) => <View key={x} style={st.tag}><Text style={{ fontFamily: FONT.bold, fontSize: 15, color: C.dark }}>{MUSCLE[x]}</Text></View>)}</Wrap>
      <Text style={T.small}>These muscles glow on the trainer.</Text>
    </Page>
  );
}

/** Make me a workout: choose the time and the body part, shake until you like it. */
export function MakerScreen({ go, back }: { go: Go; back: () => void }) {
  const s = useSave();
  const [min, setMin] = useState(15);
  const [focus, setFocus] = useState<Focus>('full');
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1e6));
  const w = useMemo(() => makeWorkout(min, focus, s.tools, s.level, seed), [min, focus, s.tools, s.level, seed]), k = KIND[w.section];
  return (
    <Page title="Make me a workout" onBack={back}>
      <Text style={T.h3}>How long?</Text>
      <Wrap>{[5, 10, 15, 20, 30, 45].map((n) => <Chip key={n} text={`${n} min`} on={min === n} onPress={() => setMin(n)} />)}</Wrap>
      <Text style={T.h3}>For what?</Text>
      <Wrap>{FOCUS.map((f) => <Chip key={f.id} text={f.name} on={focus === f.id} onPress={() => setFocus(f.id)} />)}</Wrap>
      <Text style={T.h3}>With what?</Text>
      <Wrap>{TOOLS.map((t) => <Chip key={t.id} text={t.name} on={s.tools === t.id} onPress={() => update({ tools: t.id })} />)}</Wrap>
      <Row>
        <View style={{ flex: 1 }}><Btn quiet title="Shuffle" icon="dice-multiple" onPress={() => setSeed(seed + 1)} /></View>
        <View style={{ flex: 1 }}><Btn title="Start" icon="play" from={k.from} to={k.to} onPress={() => go({ name: 'player', workout: w })} /></View>
      </Row>
      <Text style={T.h2}>{w.name}</Text>
      <StepList steps={w.steps} onMove={(id) => go({ name: 'move', id })} />
      {w.id.startsWith('mine-') ? null : <AddToPlan key={w.id} name={w.name.slice(0, 24)} items={itemsOf(w, s.my?.goal ?? 'fit', s.level).filter((x) => !WARM_IDS.includes(x.id))} />}
    </Page>
  );
}
/** My plan brings its own warm-up and cool-down. */
const WARM_IDS = ['march', 'armcircles', 'torsotwist', 'child', 'rest'];
const st = StyleSheet.create({
  day: { width: 50, height: 50, borderRadius: 25, borderWidth: 2, borderColor: 'rgba(255,255,255,0.16)', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.05)' },
  tag: { backgroundColor: C.accent, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 7 },
});

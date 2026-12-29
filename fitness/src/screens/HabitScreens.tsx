/** Daily habits, and the numbers that show real change. */
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Btn, Card, Chip, Icon, IconBtn, Page, Row, T, Tap, Wrap } from '../components/ui';
import { change, habitRate, HABITS, habitStreak, isDone, MEASURES, testDue, unitOf, type Measure } from '../engine/habits';
import { dayKey, shift } from '../engine/progress';
import { play, vibrate } from '../sound';
import { tickHabit, toggleHabit, update, useSave, writeDown } from '../store';
import { C, FONT } from '../theme';

/** Today's habits as round buttons. */
export function HabitRow({ onMore }: { onMore: () => void }) {
  const s = useSave(), today = dayKey(), mine = HABITS.filter((h) => s.habits.includes(h.id)), done = mine.filter((h) => isDone(s.ticks, today, h.id)).length;
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={T.h3}>My habits</Text>
        <Tap onPress={onMore} label="See and change my habits" style={{ flexDirection: 'row', alignItems: 'center', minHeight: 32 }}>
          <Text style={[T.small, done === mine.length && done > 0 && { color: C.good }]}>{mine.length ? (done === mine.length ? 'All done today!' : `${done} of ${mine.length} today`) : 'Choose some'}</Text>
          <Icon name="chevron-right" size={20} color={C.soft} />
        </Tap>
      </Row>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 }}>
        {mine.map((h) => {
          const on = isDone(s.ticks, today, h.id), run = habitStreak(s.ticks, h.id, today);
          return (
            <Tap key={h.id} label={`${h.name}${on ? ', done' : ''}`} on={on} onPress={() => tickHabit(h.id)} style={{ width: '25%', alignItems: 'center', gap: 4 }}>
              <View style={[st.round, on && { backgroundColor: C.good }]}><Icon name={on ? 'check-bold' : h.icon} size={26} color={on ? C.dark : C.ink} /></View>
              <Text style={[T.small, { fontSize: 12, lineHeight: 15, textAlign: 'center' }]} numberOfLines={2}>{h.name}</Text>
              {run > 1 ? <Text style={{ fontFamily: FONT.bold, fontSize: 12, color: C.gold }}>{run} days</Text> : null}
            </Tap>
          );
        })}
      </View>
    </Card>
  );
}
export function HabitsScreen({ back }: { back: () => void }) {
  const s = useSave(), today = dayKey(), mine = HABITS.filter((h) => s.habits.includes(h.id));
  return (
    <Page title="My habits" onBack={back}>
      <Text style={T.body}>Small things, done often. Start with two or three. Missing one day is fine: just do not miss two.</Text>
      {mine.map((h) => {
        const run = habitStreak(s.ticks, h.id, today);
        return (
          <Card key={h.id}>
            <Row>
              <Icon name={h.icon} size={28} color={C.good} />
              <View style={{ flex: 1 }}><Text style={T.h3}>{h.name}</Text><Text style={T.small}>{h.why}</Text></View>
              <IconBtn icon={isDone(s.ticks, today, h.id) ? 'check-bold' : 'circle-outline'} label={`${h.name} today`} on={isDone(s.ticks, today, h.id)} onPress={() => tickHabit(h.id)} />
            </Row>
            <View style={{ flexDirection: 'row', gap: 3 }} accessible accessibilityLabel={`${habitRate(s.ticks, h.id, today)} percent of the last 30 days`}>
              {Array.from({ length: 28 }, (_, i) => <View key={i} style={{ flex: 1, height: 24, borderRadius: 4, backgroundColor: isDone(s.ticks, shift(today, i - 27), h.id) ? C.good : 'rgba(255,255,255,0.1)' }} />)}
            </View>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={T.small}>{run ? `${run} ${run === 1 ? 'day' : 'days'} in a row` : 'Last four weeks'}</Text>
              <Text style={[T.small, { color: C.ink }]}>{habitRate(s.ticks, h.id, today)}%</Text>
            </Row>
          </Card>
        );
      })}
      <Text style={T.h2}>Choose your habits</Text>
      <Wrap>{HABITS.map((h) => <Chip key={h.id} text={h.name} icon={h.icon} on={s.habits.includes(h.id)} onPress={() => toggleHabit(h.id)} />)}</Wrap>
    </Page>
  );
}

/** Fitness tests and measurements: the honest answer to "is it working?" */
export function BodyScreen({ back }: { back: () => void }) {
  const s = useSave(), due = testDue(s.body, dayKey());
  return (
    <Page title="My numbers" onBack={back}>
      <Text style={T.body}>{due ? 'Time for a test! Warm up first, then do your best with good form.' : 'Your next test is four weeks after the last one. Good training shows up here.'}</Text>
      <Clock />
      {MEASURES.filter((m) => m.test).map((m) => <NumberCard key={m.id} id={m.id} />)}
      <Row style={{ justifyContent: 'space-between' }}>
        <Text style={T.h2}>Body</Text>
        <Row style={{ gap: 8 }}><Chip text="kg, cm" on={s.units === 'metric'} onPress={() => update({ units: 'metric' })} /><Chip text="lb, in" on={s.units === 'imperial'} onPress={() => update({ units: 'imperial' })} /></Row>
      </Row>
      <Text style={T.small}>Only if you want to. Weight goes up and down every day, so look at the months. Everything here stays on this phone.</Text>
      {MEASURES.filter((m) => !m.test).map((m) => <NumberCard key={m.id} id={m.id} />)}
    </Page>
  );
}
/** Weight and waist are kept in kg and cm; this shows them in the chosen units. */
const factor = (id: Measure, units: string) => (units === 'metric' ? 1 : id === 'weight' ? 2.20462 : id === 'waist' ? 1 / 2.54 : 1);
const nice = (v: number) => `${Math.round(v * 10) / 10}`;
function NumberCard({ id }: { id: Measure }) {
  const s = useSave(), m = MEASURES.find((x) => x.id === id)!, f = factor(id, s.units), unit = unitOf(id, s.units), list = s.body[id] ?? [], c = change(list);
  const [open, setOpen] = useState(false);
  const [v, setV] = useState<number | null>(null);
  const now = v ?? Math.round(((c?.last.v ?? m.start) * f) / m.step) * m.step;
  const by = (n: number) => setV(Math.max(0, Math.min(m.max, now + n * m.step)));
  const last = list.slice(-12), hi = Math.max(...last.map((p) => p.v), 1), lo = Math.min(...last.map((p) => p.v)), base = m.test ? 0 : Math.max(0, lo - (hi - lo || hi * 0.1) * 0.6);
  const diff = c ? c.by * f : 0;
  return (
    <Card>
      <Row>
        <Icon name={m.icon} size={30} color={m.test ? C.accent : C.water} />
        <View style={{ flex: 1 }}><Text style={T.h3}>{m.name}</Text><Text style={T.small}>{c ? `${nice(c.last.v * f)} ${unit}`.trim() : 'Nothing written down yet'}</Text></View>
        {c && list.length > 1 ? <Text style={[T.h2, { color: m.test && diff > 0 ? C.good : C.ink }]}>{diff > 0 ? '+' : ''}{nice(diff)} {unit}</Text> : null}
      </Row>
      {list.length > 1 ? (
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 6, height: 74 }} accessible accessibilityLabel={`From ${nice(c!.first.v * f)} to ${nice(c!.last.v * f)} ${unit}`}>
          {last.map((p, i) => (
            <View key={p.day} style={{ flex: 1, maxWidth: 46, alignItems: 'center' }}>
              <Text style={{ fontFamily: FONT.semi, fontSize: 12, color: C.soft }} numberOfLines={1}>{nice(p.v * f)}</Text>
              <View style={{ alignSelf: 'stretch', height: 5 + 50 * ((p.v - base) / (hi - base || 1)), borderRadius: 6, backgroundColor: i === last.length - 1 ? C.accent : C.card2 }} />
            </View>
          ))}
        </View>
      ) : null}
      {open ? (
        <>
          <Text style={T.small}>{m.how}</Text>
          <Row style={{ justifyContent: 'center' }}>
            {m.step < 5 ? <IconBtn icon="minus" label="A lot less" big onPress={() => by(-10)} /> : null}
            <IconBtn icon="minus" label="Less" onPress={() => by(-1)} />
            <Text style={[T.h1, { minWidth: 96, textAlign: 'center' }]}>{nice(now)} {unit}</Text>
            <IconBtn icon="plus" label="More" onPress={() => by(1)} />
            {m.step < 5 ? <IconBtn icon="plus" label="A lot more" big onPress={() => by(10)} /> : null}
          </Row>
          <Btn title="Save" icon="check-bold" onPress={() => { writeDown(id, Math.round((now / f) * 100) / 100); setV(null); setOpen(false); play('badge'); vibrate.win(); }} />
        </>
      ) : (
        <Btn quiet title="Write it down" onPress={() => setOpen(true)} />
      )}
    </Card>
  );
}
/** One minute for the squats, or a stopwatch for the plank. */
function Clock() {
  const [mode, setMode] = useState<'minute' | 'watch' | null>(null);
  const [from, setFrom] = useState(0);
  const [secs, setSecs] = useState(0);
  const running = !!mode && from > 0;
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      const t = Math.floor((Date.now() - from) / 1000);
      setSecs(t);
      if (mode === 'minute' && t >= 60) {
        setFrom(0);
        play('win');
        vibrate.win();
      }
    }, 200);
    return () => clearInterval(id);
  }, [running, from, mode]);
  const start = (m: 'minute' | 'watch') => {
    setMode(m);
    setSecs(0);
    setFrom(Date.now());
  };
  return (
    <Card style={{ alignItems: 'center' }}>
      <Text style={[T.big, { fontSize: 46, lineHeight: 52 }]}>{mode === 'minute' ? Math.max(0, 60 - secs) : secs}</Text>
      <Text style={T.small}>{mode === 'minute' ? (running ? 'Count your squats!' : 'Stop! How many squats?') : mode === 'watch' ? (running ? 'Hold your plank' : 'Seconds in your plank') : 'Seconds'}</Text>
      {running ? <Btn title="Stop" icon="stop" onPress={() => setFrom(0)} style={{ alignSelf: 'stretch' }} /> : (
        <Row style={{ alignSelf: 'stretch' }}>
          <View style={{ flex: 1 }}><Btn quiet title="Squat minute" onPress={() => start('minute')} /></View>
          <View style={{ flex: 1 }}><Btn quiet title="Plank clock" onPress={() => start('watch')} /></View>
        </Row>
      )}
    </Card>
  );
}
const st = StyleSheet.create({ round: { width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card2 } });

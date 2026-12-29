import { useMemo } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { MUSCLE } from '../components/parts';
import { Ring, TrainerView } from '../components/TrainerView';
import { Btn, Card, Icon, Page, Row, T } from '../components/ui';
import { badges, bestStreak, dayKey, muscleWeek, pointsOf, rank, shift, streakOf, week, weekday } from '../engine/progress';
import { change, MEASURES, testDue, unitOf } from '../engine/habits';
import type { Go } from '../nav';
import { badgeExtras, trainDays, useSave } from '../store';
import { HabitRow } from './HabitScreens';
import { C, FONT, KIND } from '../theme';
import { moveOf } from '../trainer/library';
import type { Muscle } from '../trainer/moves';

const STAND = moveOf('mountain');
export function ProgressScreen({ go }: { go: Go }) {
  const s = useSave(), { width } = useWindowDimensions(), W = Math.min(width, 720) - 32, today = dayKey();
  const days = useMemo(() => new Set(s.log.map((l) => l.day)), [s.log]);
  const level = rank(s.log.reduce((a, l) => a + pointsOf(l), 0)), mins = week(s.log, today), top = Math.max(20, ...mins);
  const worked = muscleWeek(s.log, today), glow = worked.map((x) => x.m);
  const missing = (Object.keys(MUSCLE) as Muscle[]).filter((m) => !glow.includes(m));
  const list = badges(s.log, today, badgeExtras(s));
  const start = shift(today, -weekday(today) - 28);
  return (
    <Page bottom={110}>
      <Text style={T.h1} accessibilityRole="header">Your progress</Text>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 18 }}>
        <Ring size={104} part={level.have / level.need} color={C.gold}>
          <Text style={T.small}>Level</Text>
          <Text style={[T.big, { fontSize: 34, lineHeight: 36 }]}>{level.level}</Text>
        </Ring>
        <View style={{ flex: 1, gap: 3 }}>
          <Text style={T.h1}>{level.title}</Text>
          <Text style={T.body}>{level.need - level.have} points to level {level.level + 1}</Text>
          <Text style={T.small}>10 points a minute, 2 for each exercise, 20 for a full workout</Text>
        </View>
      </Card>
      <Row>
        <Num icon="fire" color={C.accent} n={streakOf(days, today, trainDays(s)).now} text="streak" />
        <Num icon="trophy" color={C.gold} n={bestStreak(days, trainDays(s))} text="best streak" />
        <Num icon="check-bold" color={C.good} n={s.log.length} text="workouts" />
        <Num icon="clock-outline" color={C.water} n={s.log.reduce((a, l) => a + l.mins, 0)} text="minutes" />
      </Row>
      <Card>
        <Text style={T.h2}>Is it working?</Text>
        {MEASURES.filter((m) => m.test).map((m) => {
          const c = change(s.body[m.id]);
          return <Row key={m.id}><Icon name={m.icon} color={C.accent} /><Text style={[T.body, { flex: 1 }]}>{m.name}</Text><Text style={T.h3}>{c ? `${c.first.v}${c.by ? ` → ${c.last.v}` : ''} ${unitOf(m.id, 'metric')}` : '…'}</Text></Row>;
        })}
        <Text style={T.small}>{testDue(s.body, today) ? 'Three short tests show how strong you are today. Repeat them every four weeks and see the change.' : 'Test again four weeks after the last one.'}</Text>
        <Btn quiet={!testDue(s.body, today)} title={testDue(s.body, today) ? 'Test myself' : 'My numbers'} icon="chart-line-variant" onPress={() => go({ name: 'body' })} />
      </Card>
      <HabitRow onMore={() => go({ name: 'habits' })} />
      <Card>
        <Row style={{ justifyContent: 'space-between' }}><Text style={T.h2}>This week</Text><Text style={T.small}>{mins.reduce((a, b) => a + b, 0)} minutes</Text></Row>
        <Row style={{ alignItems: 'flex-end', gap: 8, height: 136 }}>
          {mins.map((m, i) => (
            <View key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'flex-end', height: 136, gap: 4 }} accessible accessibilityLabel={`${m} minutes`}>
              {m ? <Text style={[T.small, { color: C.ink }]}>{m}</Text> : null}
              <View style={{ alignSelf: 'stretch', height: Math.max(5, (m / top) * 86), borderRadius: 7, backgroundColor: m ? C.accent : 'rgba(255,255,255,0.12)' }} />
              <Text style={[T.small, i === weekday(today) && { color: C.ink, fontFamily: FONT.bold }]}>{'MTWTFSS'[i]}</Text>
            </View>
          ))}
        </Row>
      </Card>
      <Card style={{ padding: 0 }}>
        <TrainerView move={STAND} trainer={s.trainer} width={W} height={290} room="gym" muscles={glow} spin={24} />
        <View style={{ padding: 16, paddingTop: 4, gap: 4 }}>
          <Text style={T.h2}>Muscle map</Text>
          <Text style={T.body}>{worked.length ? `Glowing: trained in the last 7 days. Most: ${MUSCLE[worked[0].m].toLowerCase()}.` : 'Finish a workout and the muscles you used light up here.'}</Text>
          {worked.length && missing.length ? <Text style={[T.body, { color: C.gold }]}>Still waiting: {missing.map((m) => MUSCLE[m].toLowerCase()).join(', ')}</Text> : null}
        </View>
      </Card>
      <Card>
        <Text style={T.h2}>Last five weeks</Text>
        {[0, 1, 2, 3, 4].map((r) => (
          <Row key={r} style={{ justifyContent: 'space-between', gap: 4 }}>
            {[0, 1, 2, 3, 4, 5, 6].map((c) => {
              const d = shift(start, r * 7 + c), log = s.log.filter((l) => l.day === d);
              return (
                <View key={c} accessible accessibilityLabel={`${d}: ${log.length ? log.map((l) => l.name).join(', ') : 'no workout'}`} style={{ flex: 1, height: 36, borderRadius: 11, alignItems: 'center', justifyContent: 'center', backgroundColor: log.length ? KIND[log[log.length - 1].section].from : 'rgba(255,255,255,0.07)', opacity: d > today ? 0.35 : 1, borderWidth: d === today ? 2 : 0, borderColor: C.ink }}>
                  <Text style={{ fontFamily: FONT.semi, fontSize: 14, color: log.length ? C.dark : C.soft }}>{Number(d.slice(8))}</Text>
                </View>
              );
            })}
          </Row>
        ))}
        <Row style={{ flexWrap: 'wrap', gap: 12 }}>{(['home', 'gym', 'yoga', 'stretch'] as const).map((x) => <Row key={x} style={{ gap: 5 }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: KIND[x].from }} /><Text style={T.small}>{KIND[x].name}</Text></Row>)}</Row>
      </Card>
      <Text style={T.h2}>Badges, {list.filter((b) => b.have >= b.goal).length} of {list.length}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {list.map((b) => {
          const got = b.have >= b.goal;
          return (
            <View key={b.id} accessible accessibilityLabel={`${b.name}: ${b.what}. ${got ? 'Earned' : `${b.have} of ${b.goal}`}`} style={{ width: (W - 20) / 3, minHeight: 158, backgroundColor: C.card, borderRadius: 20, padding: 9, alignItems: 'center', gap: 4 }}>
              <View style={{ width: 54, height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center', backgroundColor: got ? C.gold : C.card2 }}><Text style={{ fontFamily: FONT.black, fontSize: b.icon.length > 1 ? 19 : 25, color: got ? C.dark : C.soft }}>{b.icon}</Text></View>
              <Text style={[T.h3, { fontSize: 15, textAlign: 'center' }]}>{b.name}</Text>
              <Text style={[T.small, { fontSize: 13, lineHeight: 16, textAlign: 'center' }]}>{b.what}</Text>
              {got ? null : <Text style={[T.small, { color: C.ink, fontSize: 13 }]}>{b.have} of {b.goal}</Text>}
            </View>
          );
        })}
      </View>
    </Page>
  );
}
const Num = ({ icon, color, n, text }: { icon: string; color: string; n: number; text: string }) => (
  <View accessible accessibilityLabel={`${n} ${text}`} style={{ flex: 1, backgroundColor: C.card, borderRadius: 20, paddingVertical: 10, alignItems: 'center' }}>
    <Icon name={icon} color={color} />
    <Text style={T.h2} numberOfLines={1} adjustsFontSizeToFit>{n}</Text>
    <Text style={{ fontFamily: FONT.body, fontSize: 12, color: C.soft }} numberOfLines={1} adjustsFontSizeToFit>{text}</Text>
  </View>
);

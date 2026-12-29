import { LinearGradient } from 'expo-linear-gradient';
import { useMemo } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Hard } from '../components/parts';
import { TrainerView } from '../components/TrainerView';
import { Btn, Card, Icon, IconBtn, Page, Row, T, Tap } from '../components/ui';
import { dayKey, streakOf, week, weekday } from '../engine/progress';
import { GLASSES, TIPS } from '../engine/food';
import { GOALS, isEasyWeek, myWorkout, WEEKS, weekOf, weekState } from '../engine/myplan';
import { FIRST, minutesOf, newOn, planDay, planOf, PLAN_DAYS, WORKOUTS } from '../engine/workouts';
import type { Go, Tab } from '../nav';
import { drink, foodToday, nextDay, trainDays, useSave } from '../store';
import { C, FONT, KIND } from '../theme';
import { MOVES, moveOf } from '../trainer/library';
import { HabitRow } from './HabitScreens';

export function TodayScreen({ go, onTab }: { go: Go; onTab: (t: Tab) => void }) {
  const s = useSave(), { width } = useWindowDimensions(), today = dayKey();
  const w = Math.min(width, 720) - 32, h = Math.round(Math.min(330, w * 0.86));
  const plan = s.plan ? planOf(s.plan.id) : null, day = s.plan ? nextDay(s.plan) : 1;
  const finished = !!s.plan && s.plan.done.length >= PLAN_DAYS;
  // my own plan comes first, then the 30-day plan, then the workout of the day
  const my = s.coached ? s.my : null, wk = my ? weekOf(my, today) : 1, state = my ? weekState(my, s.log, today) : null;
  const due = state?.due ?? null, mine = my && due !== null ? myWorkout(my, due, wk, s.level) : null, late = due !== null && due !== weekday(today);
  const other = !s.coached ? FIRST : plan && !finished ? planDay(plan, day, s.level) : WORKOUTS[(weekday(today) * 5 + 1) % 10];
  const workout = mine ?? other;
  const k = KIND[workout.section], news = !mine && s.coached && plan && !finished ? newOn(plan, day) : null;
  const hero = news ?? moveOf(workout.steps[Math.floor(workout.steps.length / 2)].id);
  const days = useMemo(() => new Set(s.log.map((l) => l.day)), [s.log]);
  const streak = streakOf(days, today, trainDays(s)), mins = week(s.log, today), done = mins.filter((x) => x > 0).length, didToday = days.has(today);
  const food = foodToday(s), hour = new Date().getHours();
  const open = () => (s.coached ? go({ name: 'workout', workout, day: !mine && plan && !finished ? { id: plan.id, day } : undefined }) : go({ name: 'player', workout: FIRST, coach: true }));

  return (
    <Page bottom={110}>
      <Row>
        <View style={{ flex: 1 }}>
          <Text style={T.small}>{hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening'}</Text>
          <Text style={T.h1}>{didToday ? 'Done for today!' : 'Ready to move?'}</Text>
        </View>
        <Tap onPress={() => onTab('progress')} label={`Streak: ${streak.now}`} style={st.flame}>
          <Icon name="fire" size={26} color={streak.now ? C.accent : C.soft} />
          <Text style={T.h2}>{streak.now}</Text>
        </Tap>
        <IconBtn icon="cog" label="Settings" onPress={() => go({ name: 'settings' })} />
      </Row>

      <Tap onPress={open} label={`${workout.name}, ${minutesOf(workout)} minutes`} style={{ borderRadius: 30, overflow: 'hidden', width: w }}>
        <TrainerView move={hero} trainer={s.trainer} width={w} height={h} room={workout.section} bottom={98} />
        <LinearGradient colors={['transparent', 'rgba(13,17,40,0.94)']} style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: h * 0.55 }} />
        <View style={st.heroText}>
          <Text style={{ fontFamily: FONT.bold, fontSize: 14, color: k.to }}>{!s.coached ? 'Start here' : mine ? (late ? `My plan, still open from ${DAYS[due!]}` : `My plan, week ${wk}`) : plan && !finished ? plan.name : 'Workout of the day'}</Text>
          <Text style={T.big} numberOfLines={1} adjustsFontSizeToFit>{workout.name}</Text>
          <Text style={[T.body, { color: C.ink }]} numberOfLines={1}>{workout.sub}</Text>
        </View>
      </Tap>
      <Btn title={!s.coached ? 'Try it, 2 minutes' : `${didToday ? 'One more' : 'Start'}, ${minutesOf(workout)} min`} icon="play" from={k.from} to={k.to} onPress={open} />

      {my && state ? (
        <Tap onPress={() => go({ name: 'my' })} label="My plan" style={st.wide}>
          <Icon name={GOALS.find((g) => g.id === my.goal)!.icon} size={32} color={C.accent} />
          <View style={{ flex: 1 }}>
            <Text style={T.h3}>{mine ? 'My plan' : state.planned.includes(weekday(today)) ? 'Today’s training is done' : 'Rest day in your plan'}</Text>
            <Text style={T.small}>{state.done.size} of {state.planned.length} this week{state.next !== null ? `, next on ${DAYS[state.next]}` : ''}{wk <= WEEKS && isEasyWeek(wk) ? '. Lighter week' : ''}</Text>
          </View>
          <Icon name="chevron-right" color={C.soft} />
        </Tap>
      ) : s.coached ? (
        <Tap onPress={() => go({ name: 'build' })} label="Build my plan" style={[st.wide, { borderWidth: 2, borderColor: C.accent }]}>
          <Icon name="target" size={32} color={C.accent} />
          <View style={{ flex: 1 }}>
            <Text style={T.h3}>Build my plan</Text>
            <Text style={T.small}>Your goal, your days, your exercises. Change anything</Text>
          </View>
          <Icon name="chevron-right" color={C.soft} />
        </Tap>
      ) : null}
      {s.coached ? <HabitRow onMore={() => go({ name: 'habits' })} /> : null}
      {my ? null : !plan || finished ? (
        <Tap onPress={() => go({ name: 'plans' })} label="Choose a 30-day plan" style={st.wide}>
          <Icon name="calendar-star" size={32} color={C.gold} />
          <View style={{ flex: 1 }}>
            <Text style={T.h3}>{finished ? 'Plan finished! Choose the next one' : 'Choose a 30-day plan'}</Text>
            <Text style={T.small}>A new workout every day, a bit stronger each time</Text>
          </View>
          <Icon name="chevron-right" color={C.soft} />
        </Tap>
      ) : null}

      <Card>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={T.h3}>This week</Text>
          <Text style={[T.small, { color: done >= s.goal ? C.good : C.soft }]}>{done >= s.goal ? 'Goal reached!' : `${done} of ${s.goal} days`}</Text>
        </Row>
        <Row style={{ justifyContent: 'space-between', gap: 4 }}>
          {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => {
            const now = i === weekday(today);
            return (
              <View key={i} style={{ alignItems: 'center', gap: 5 }} accessible accessibilityLabel={`${DAYS[i]}: ${mins[i] ? `${mins[i]} minutes` : 'nothing yet'}`}>
                <View style={[st.dot, mins[i] > 0 && { backgroundColor: C.accent }, now && { borderWidth: 2, borderColor: C.ink }]}>{mins[i] > 0 ? <Icon name="check-bold" size={20} color={C.dark} /> : null}</View>
                <Text style={[T.small, now && { color: C.ink, fontFamily: FONT.bold }]}>{d}</Text>
              </View>
            );
          })}
        </Row>
        {streak.rest && !didToday ? <Text style={T.small}>Yesterday was your rest day. Your streak is safe if you move today.</Text> : null}
      </Card>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Tile w={(w - 12) / 2} title="Make me one" sub="Your time, your body part" kind="home" icon="dice-multiple" onPress={() => go({ name: 'maker' })} />
        <Tile w={(w - 12) / 2} title="Breathe" sub="Slow down for a minute" kind="breathe" onPress={() => go({ name: 'breathe' })} />
        <Tile w={(w - 12) / 2} title="Eat well" sub="Ideas for every meal" kind="food" onPress={() => onTab('food')} />
        <Tile w={(w - 12) / 2} title="Learn a move" sub={`${MOVES.length} exercises in 3D`} kind="gym" icon="human" onPress={() => onTab('train')} />
      </View>

      <Card>
        <Row>
          <Icon name="cup-water" size={30} color={C.water} />
          <View style={{ flex: 1 }}>
            <Text style={T.h3}>Water: {food.water} of {GLASSES}</Text>
            <View style={{ height: 8, borderRadius: 4, backgroundColor: 'rgba(255,255,255,0.13)', marginTop: 6, overflow: 'hidden' }}>
              <View style={{ height: 8, width: `${Math.min(100, (food.water / GLASSES) * 100)}%`, backgroundColor: C.water }} />
            </View>
          </View>
          <IconBtn icon="plus" label="One more glass" onPress={() => drink(1)} />
        </Row>
      </Card>
      <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Icon name="lightbulb-on-outline" size={26} color={C.gold} />
        <Text style={[T.body, { flex: 1 }]}>{TIPS[Number(today.slice(8)) % TIPS.length]}</Text>
      </Card>
      <Row style={{ justifyContent: 'center' }}>
        <Hard level={s.level} />
        <Text style={T.small}>Listen to your body. Stop if something hurts.</Text>
      </Row>
    </Page>
  );
}
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
function Tile({ w, title, sub, kind, icon, onPress }: { w: number; title: string; sub: string; kind: keyof typeof KIND; icon?: string; onPress: () => void }) {
  const k = KIND[kind];
  return (
    <Tap onPress={onPress} label={title} style={{ width: w, minHeight: 124, borderRadius: 24, overflow: 'hidden', padding: 14, justifyContent: 'space-between' }}>
      <LinearGradient colors={[k.from, k.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Icon name={icon ?? k.icon} size={34} color={C.dark} />
      <View>
        <Text style={{ fontFamily: FONT.black, fontSize: 19, color: C.dark }}>{title}</Text>
        <Text style={{ fontFamily: FONT.semi, fontSize: 14, color: C.dark }}>{sub}</Text>
      </View>
    </Tap>
  );
}
const st = StyleSheet.create({
  flame: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 13, height: 48, borderRadius: 24, backgroundColor: C.card },
  heroText: { position: 'absolute', left: 18, right: 18, bottom: 14 },
  wide: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.card2, borderRadius: 22, padding: 16 },
  dot: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
});

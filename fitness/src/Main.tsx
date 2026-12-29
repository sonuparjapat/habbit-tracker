import { useCallback, useEffect, useMemo, useState } from 'react';
import { BackHandler, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, Tap } from './components/ui';
import { badges, dayKey, streakOf, type Badge, type Log } from './engine/progress';
import { FIRST, musclesOf } from './engine/workouts';
import type { Go, Place, Tab } from './nav';
import { BreatheScreen } from './screens/BreatheScreen';
import { DoneScreen } from './screens/DoneScreen';
import { FoodScreen } from './screens/FoodScreen';
import { BodyScreen, HabitsScreen } from './screens/HabitScreens';
import { BuildScreen, DayScreen, MyScreen, PickScreen } from './screens/MyPlanScreen';
import { MakerScreen, MoveScreen, PlanScreen, WorkoutScreen } from './screens/PlanScreen';
import { PlayerScreen, type Result } from './screens/PlayerScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { TodayScreen } from './screens/TodayScreen';
import { PlansScreen, TrainScreen } from './screens/TrainScreen';
import { WelcomeScreen } from './screens/WelcomeScreen';
import { setReminder } from './reminders';
import { badgeExtras, finishWorkout, getSave, trainDays, update, useSave, type Save } from './store';
import { C, FONT } from './theme';

const TABS: { id: Tab; name: string; icon: string }[] = [
  { id: 'today', name: 'Today', icon: 'home-variant' },
  { id: 'train', name: 'Train', icon: 'dumbbell' },
  { id: 'food', name: 'Food', icon: 'food-apple' },
  { id: 'progress', name: 'Progress', icon: 'chart-bar' },
];
const earned = (s: Save) => badges(s.log, dayKey(), badgeExtras(s)).filter((b) => b.have >= b.goal);

/** All screens after loading. The places you opened are kept in a list; "back" closes the last one. */
export function Main() {
  const s = useSave(), insets = useSafeAreaInsets();
  const [tab, setTab] = useState<Tab>('today');
  const [path, setPath] = useState<Place[]>([{ name: 'tabs' }]);
  const [done, setDone] = useState<{ log: Log; streak: number; won: Badge[] } | null>(null);
  const place = path[path.length - 1];
  const go: Go = useCallback((p) => setPath((l) => [...l, p]), []);
  const back = useCallback(() => setPath((l) => (l.length > 1 ? l.slice(0, -1) : l)), []);
  const home = useCallback(() => {
    setDone(null);
    setPath([{ name: 'tabs' }]);
    setTab('today');
  }, []);

  // Android back button: during a workout it does nothing by accident (the cross asks first)
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (done) return home(), true;
      if (place.name === 'player') return true;
      if (path.length > 1) return back(), true;
      if (tab !== 'today') return setTab('today'), true;
      return false;
    });
    return () => sub.remove();
  }, [done, place, path.length, tab, home, back]);

  const finish = useCallback(
    (r: Result) => {
      if (place.name !== 'player') return;
      const w = place.workout, before = new Set(earned(getSave()).map((b) => b.id)), today = dayKey();
      const enough = r.moves >= w.steps.length / 2; // half of it is enough to count as done in a plan
      const log: Log = { day: today, id: enough || !w.id.startsWith('mine-') ? w.id : `part-${w.id}`, name: w.name, section: w.section, mins: r.mins, moves: r.moves, muscles: musclesOf(w), full: r.full };
      finishWorkout(log, place.day && enough ? place.day : undefined);
      const now = getSave();
      setDone({ log, streak: streakOf(new Set(now.log.map((l) => l.day)), today, trainDays(now)).now, won: earned(now).filter((b) => !before.has(b.id)) });
    },
    [place],
  );
  // the reminder names the workout of the day, so it is set again when the plan changes
  const names = [0, 1, 2, 3, 4, 5, 6].map((d) => s.my?.days[d]?.name ?? '').join('|'), at = s.settings.reminder;
  useEffect(() => {
    const id = at ? setTimeout(() => setReminder(at, names.split('|')), 1500) : undefined;
    return () => clearTimeout(id);
  }, [at, names]);

  const body = useMemo(() => {
    if (place.name === 'plans') return <PlansScreen go={go} back={back} />;
    if (place.name === 'plan') return <PlanScreen id={place.id} go={go} back={back} />;
    if (place.name === 'workout') return <WorkoutScreen workout={place.workout} day={place.day} go={go} back={back} />;
    if (place.name === 'move') return <MoveScreen id={place.id} back={back} />;
    if (place.name === 'maker') return <MakerScreen go={go} back={back} />;
    if (place.name === 'build') return <BuildScreen go={go} back={back} />;
    if (place.name === 'my') return <MyScreen go={go} back={back} />;
    if (place.name === 'day') return <DayScreen d={place.d} go={go} back={back} />;
    if (place.name === 'pick') return <PickScreen d={place.d} back={back} />;
    if (place.name === 'habits') return <HabitsScreen back={back} />;
    if (place.name === 'body') return <BodyScreen back={back} />;
    if (place.name === 'breathe') return <BreatheScreen back={back} />;
    if (place.name === 'settings') return <SettingsScreen go={go} back={back} />;
    if (place.name === 'player') return <PlayerScreen workout={place.workout} coach={place.coach} onDone={finish} onQuit={back} />;
    return null;
  }, [place, go, back, finish]);

  if (done) return <DoneScreen {...done} onHome={home} onBuild={() => { home(); go({ name: 'build' }); }} />;
  if (!s.ready)
    return (
      <WelcomeScreen
        onStart={() => {
          update({ ready: true });
          go({ name: 'player', workout: FIRST, coach: true });
        }}
        onLook={() => update({ ready: true })}
      />
    );
  if (body) return body;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg }}>
      {tab === 'today' ? <TodayScreen go={go} onTab={setTab} /> : tab === 'train' ? <TrainScreen go={go} /> : tab === 'food' ? <FoodScreen /> : <ProgressScreen go={go} />}
      <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: insets.bottom + 6, paddingTop: 8, paddingHorizontal: 10, flexDirection: 'row', justifyContent: 'center', backgroundColor: '#141A3E', borderTopWidth: 1, borderColor: C.line }}>
        {TABS.map((t) => {
          const on = tab === t.id;
          return (
            <Tap key={t.id} label={t.name} on={on} onPress={() => setTab(t.id)} style={{ flex: 1, maxWidth: 170, alignItems: 'center', gap: 2 }}>
              <View style={{ width: 60, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? C.accent : 'transparent' }}><Icon name={t.icon} size={24} color={on ? C.dark : C.soft} /></View>
              <Text style={{ fontFamily: FONT.semi, fontSize: 13, color: on ? C.ink : C.soft }}>{t.name}</Text>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

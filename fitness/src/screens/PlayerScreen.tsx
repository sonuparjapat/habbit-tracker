import { useKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ring, TrainerView } from '../components/TrainerView';
import { Btn, Icon, IconBtn, Row, T, Tap } from '../components/ui';
import { addTime, back, begin, next, repsNow, shown, tick, type Event, type Play } from '../engine/player';
import { amountOf, repSecs, type Workout } from '../engine/workouts';
import { lockScreen } from '../screen';
import { hush, play as sfx, playSong, say, syncMusic, vibrate } from '../sound';
import { setKg, updateSettings, useSave } from '../store';
import { C, FONT, KIND } from '../theme';
import { moveOf } from '../trainer/library';

const CHEER = ['Strong!', 'Beautiful.', 'You are doing great.', 'Keep that up!', 'Nice work.', 'That is the way!'];
/** What the coach asks for in the first workout. Every step waits until the user really does it. */
const COACH = [
  { at: 'ready', text: 'Slide your finger across the trainer to see the move from every side.', icon: 'gesture-swipe-horizontal' },
  { at: 'ready', text: 'Now press Start and move together with the trainer.', icon: 'play' },
  { at: 'work', text: 'Need a moment? Press Pause now, to try it.', icon: 'pause' },
  { at: 'work', text: 'Good. Press Play to go on.', icon: 'play' },
  { at: 'rest', text: 'This is your rest. Press +10 s when you want a longer one.', icon: 'timer-plus-outline' },
] as const;

export type Result = { mins: number; moves: number; full: boolean };

/** The workout itself: the trainer shows it, the clock counts it and the voice says it. */
export function PlayerScreen({ workout, coach, onDone, onQuit }: { workout: Workout; coach?: boolean; onDone: (r: Result) => void; onQuit: () => void }) {
  useKeepAwake();
  const save = useSave(), { settings } = save, insets = useSafeAreaInsets(), { width, height } = useWindowDimensions(), calm = useReducedMotion();
  const steps = workout.steps, k = KIND[workout.section];
  const live = useRef<Play>(begin()); // the real clock; `p` is what the screen shows
  const [p, setP] = useState<Play>(begin);
  const [paused, setPaused] = useState(false);
  const [asking, setAsking] = useState(false); // "leave the workout?"
  const [lesson, setLesson] = useState(coach ? 0 : COACH.length);
  const [cheer, setCheer] = useState<string | null>(null);
  const ended = useRef(false);

  useEffect(() => {
    lockScreen(settings.screen);
  }, [settings.screen]);
  useEffect(() => {
    playSong(workout.section === 'gym' ? 'groove' : workout.section === 'home' ? 'power' : 'calm');
    const first = moveOf(steps[0].id);
    say(`Get ready. First: ${first.name}. ${first.how[0]}`);
    return () => {
      playSong(null);
      hush();
      lockScreen('upright');
    };
  }, [steps, workout.section]);
  // leaving the app pauses the workout
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s !== 'active') setPaused(true);
    });
    return () => sub.remove();
  }, []);

  const show = useCallback((q: Play) => {
    live.current = q;
    setP(q);
  }, []);
  /** Says and plays what just happened. */
  const tell = useCallback(
    (events: Event[], q: Play) => {
      for (const e of events) {
        const s = steps[q.i], m = moveOf(s.id);
        if (e.k === 'go') {
          sfx('go');
          vibrate.hit();
          say(s.other ? 'Other side.' : `${m.name}. ${s.reps ? `${s.reps} times` : `${s.secs} seconds`}.`);
        } else if (e.k === 'rep') {
          sfx('rep');
          vibrate.soft();
          const left = (s.reps ?? 0) - e.n;
          if (left === 3 && (s.reps ?? 0) > 6) say('Last three!');
          else if (repSecs(m) >= 1.7 && left > 0 && left !== 2) say(String(e.n));
        } else if (e.k === 'half') {
          sfx('half');
          say('Halfway.');
        } else if (e.k === 'count') {
          sfx('count');
          say(String(e.n));
        } else if (e.k === 'next') {
          sfx('rest');
          vibrate.win();
          const n = steps[q.i + 1], nm = moveOf(n.id), word = CHEER[q.i % CHEER.length];
          setCheer(word);
          say(n.other ? 'Change sides.' : `${word} Rest. Next: ${nm.name}.`);
        }
      }
    },
    [steps],
  );
  const end = useCallback(
    (q: Play) => {
      if (ended.current) return;
      ended.current = true;
      onDone({ mins: Math.max(1, Math.round(q.active / 60)), moves: q.done, full: q.skipped === 0 });
    },
    [onDone],
  );
  const waiting = lesson < COACH.length && COACH[lesson].at === p.phase && !(COACH[lesson].at === 'work' && p.t < 4);
  const stopped = asking || (waiting && lesson !== 2) || (paused && !waiting);
  useEffect(() => {
    if (stopped) return;
    let last = performance.now();
    const id = setInterval(() => {
      const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000);
      last = now;
      const r = tick(live.current, steps, dt);
      show(r.play);
      tell(r.events, r.play);
      if (r.play.phase === 'done') end(r.play);
    }, 100);
    return () => clearInterval(id);
  }, [stopped, steps, show, tell, end]);
  useEffect(() => {
    syncMusic(!(paused || asking) && AppState.currentState !== 'background');
  }, [paused, asking]);

  const jump = (q: Play) => {
    if (q === live.current) return;
    if (q.phase === 'work') tell([{ k: 'go' }], q);
    else if (q.phase === 'rest') tell([{ k: 'next' }], q);
    show(q);
    if (q.phase === 'done') end(q);
  };
  const onPause = () => {
    if (lesson === 2) {
      setPaused(true);
      setLesson(3);
      return;
    }
    if (lesson === 3) {
      setPaused(false);
      setLesson(4);
      return;
    }
    if (paused) sfx('go');
    else hush();
    setPaused(!paused);
  };
  const onNext = () => {
    if (lesson < 2) setLesson(2);
    setPaused(false);
    jump(next(live.current, steps));
  };
  const more = () => {
    if (lesson === 4) setLesson(5);
    show(addTime(live.current));
  };

  const s = shown(p, steps), m = moveOf(s.id), wide = width > height;
  const left = Math.max(0, Math.ceil(p.long - p.t)), reps = repsNow(s, p.t), working = p.phase === 'work';
  const boxW = wide ? Math.round(width * 0.56) : width, boxH = wide ? height : Math.round(height * 0.58);
  const small = !wide && height < 700, ring = wide ? Math.min(150, height * 0.4) : small ? 118 : 150;
  const tip = waiting ? COACH[lesson] : null;

  const target = (n: number[]) => !!tip && n.includes(lesson);
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, flexDirection: wide ? 'row' : 'column' }}>
      <View style={{ width: boxW, height: boxH }}>
        <TrainerView move={m} trainer={save.trainer} width={boxW} height={boxH} room={workout.section} other={s.other} playing={!paused && !asking} restart={`${p.phase} ${p.i}`} turnable top={wide ? insets.top + 20 : insets.top + 62} bottom={wide ? 10 : 34} onTurned={() => lesson === 0 && setLesson(1)} />
        <Row style={{ position: 'absolute', left: insets.left + 12, right: 12, top: insets.top + 10 }}>
          <IconBtn icon="close" label="Leave the workout" onPress={() => setAsking(true)} />
          <View style={{ flex: 1 }} />
          <IconBtn icon={settings.voice ? 'account-voice' : 'account-voice-off'} label={settings.voice ? 'Voice on' : 'Voice off'} onPress={() => { hush(); updateSettings({ voice: !settings.voice }); }} />
          <IconBtn icon={settings.music ? 'music' : 'music-off'} label={settings.music ? 'Music on' : 'Music off'} onPress={() => { updateSettings({ music: !settings.music }); syncMusic(); }} />
          <IconBtn icon="phone-rotate-landscape" label="Turn the screen" onPress={() => updateSettings({ screen: settings.screen === 'upright' ? 'sideways' : 'upright' })} />
        </Row>
        {lesson === 0 && tip ? <View pointerEvents="none" style={[StyleSheet.absoluteFill, st.target]} /> : null}
      </View>

      <View style={[st.panel, wide ? { paddingTop: insets.top + 12, paddingRight: insets.right + 14, justifyContent: 'center' } : { marginTop: -26, borderTopLeftRadius: 28, borderTopRightRadius: 28 }, { paddingBottom: insets.bottom + 12 }]}>
        <LinearGradient colors={p.phase === 'rest' ? ['#1E4A5E', C.bg] : [C.bg2, C.bg]} style={StyleSheet.absoluteFill} />
        <View accessible accessibilityLabel={`Exercise ${p.i + 1} of ${steps.length}`} style={{ flexDirection: 'row', gap: 3 }}>
          {steps.map((_, i) => (
            <View key={i} style={{ flex: 1, height: 6, borderRadius: 3, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.15)' }}>
              <View style={{ height: 6, backgroundColor: k.from, width: `${i < p.i || (i === p.i && p.phase === 'rest') ? 100 : i === p.i && working ? Math.min(100, (p.t / p.long) * 100) : 0}%` }} />
            </View>
          ))}
        </View>

        {tip ? (
          <Animated.View key={lesson} entering={calm ? undefined : FadeInDown} style={st.coach} accessibilityLiveRegion="polite">
            <Icon name={tip.icon} size={26} color={C.dark} />
            <Text style={{ flex: 1, fontFamily: FONT.bold, fontSize: 16, lineHeight: 21, color: C.dark }}>{tip.text}</Text>
          </Animated.View>
        ) : null}

        {cheer && p.phase === 'rest' && !tip ? <Animated.Text key={`${cheer}${p.i}`} entering={calm ? undefined : ZoomIn.springify()} style={st.cheer}>{cheer}</Animated.Text> : null}
        <Row style={{ gap: 16, flex: wide ? undefined : 1 }}>
          <Ring size={ring} part={working ? p.t / p.long : 1 - p.t / p.long} color={p.phase === 'rest' ? '#5CC4FF' : k.from} thick={ring * 0.085}>
            {working && s.reps ? (
              <>
                <Text style={[st.big, { fontSize: ring * 0.36, lineHeight: ring * 0.4 }]}>{reps}</Text>
                <Text style={T.small}>of {s.reps}</Text>
              </>
            ) : (
              <>
                <Text style={[st.big, { fontSize: ring * 0.36, lineHeight: ring * 0.4 }]}>{left}</Text>
                <Text style={T.small}>seconds</Text>
              </>
            )}
          </Ring>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ fontFamily: FONT.bold, fontSize: 14, color: p.phase === 'rest' ? C.water : k.from }}>
              {p.phase === 'ready' ? 'Get ready' : p.phase === 'rest' ? (s.other ? 'Change sides' : 'Rest, then') : paused ? 'Paused' : `${p.i + 1} of ${steps.length}${s.other ? ', other side' : ''}`}
            </Text>
            <Text style={[T.h1, small && { fontSize: 22 }]} numberOfLines={2} adjustsFontSizeToFit>{m.name}</Text>
            <Text style={small ? T.small : T.body} numberOfLines={small ? 2 : 3}>{working ? m.how[Math.floor(p.t / 5) % 3] : `${amountOf(s)}. ${m.how[0]}`}</Text>
            {m.gear?.hold && !working ? (
              <Row style={{ gap: 6, marginTop: 4 }}>
                <Tap label="Less weight" onPress={() => setKg(m.id, (save.kg[m.id] ?? 0) - 1)} style={st.kg}><Icon name="minus" size={20} /></Tap>
                <Text style={[T.h3, { minWidth: 66, textAlign: 'center' }]}>{save.kg[m.id] ? `${save.kg[m.id]} kg` : 'Weight?'}</Text>
                <Tap label="More weight" onPress={() => setKg(m.id, (save.kg[m.id] ?? 0) + 1)} style={st.kg}><Icon name="plus" size={20} /></Tap>
              </Row>
            ) : null}
          </View>
        </Row>

        <Row style={{ justifyContent: 'center', gap: 14 }}>
          {p.phase === 'work' ? (
            <>
              <IconBtn big icon="skip-previous" label="Start again or go back" onPress={() => jump(back(live.current, steps))} disabled={!!tip} />
              <Glow on={target([2, 3])}>
                <Tap onPress={onPause} label={paused ? 'Play' : 'Pause'} style={st.main}>
                  <LinearGradient colors={[k.from, k.to]} style={StyleSheet.absoluteFill} />
                  <Icon name={paused ? 'play' : 'pause'} size={40} color={C.dark} />
                </Tap>
              </Glow>
              <IconBtn big icon="skip-next" label="Next exercise" onPress={onNext} disabled={!!tip} />
            </>
          ) : (
            <>
              <Glow on={target([4])} style={{ flex: 1 }}>
                <Btn quiet title="+10 s" onPress={more} disabled={!!tip && lesson !== 4} />
              </Glow>
              <Glow on={target([1])} style={{ flex: 2 }}>
                <Btn title={p.phase === 'ready' ? 'Start' : 'Skip rest'} icon="play" from={k.from} to={k.to} onPress={onNext} disabled={!!tip && lesson !== 1} />
              </Glow>
            </>
          )}
        </Row>
      </View>

      {asking ? (
        <View style={[StyleSheet.absoluteFill, st.over]}>
          <View style={st.ask}>
            <Text style={T.h1}>Leave now?</Text>
            <Text style={T.body}>{p.done ? `You finished ${p.done} of ${steps.length} exercises. Save them, or keep going?` : 'Even a few minutes count. Shall we go on?'}</Text>
            <Btn title="Keep going" icon="play" from={k.from} to={k.to} onPress={() => setAsking(false)} />
            {p.done ? <Btn quiet title="Save and finish" onPress={() => end({ ...live.current, skipped: live.current.skipped + 1 })} /> : null}
            <Btn quiet title="Leave" onPress={onQuit} />
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** A soft pulsing frame around the button the coach talks about. */
function Glow({ on, children, style }: { on: boolean; children: React.ReactNode; style?: object }) {
  const t = useSharedValue(0), calm = useReducedMotion();
  useEffect(() => {
    t.value = on && !calm ? withRepeat(withTiming(1, { duration: 700 }), -1, true) : withTiming(on ? 1 : 0);
  }, [on, calm, t]);
  const a = useAnimatedStyle(() => ({ opacity: t.value, transform: [{ scale: 1 + t.value * 0.04 }] }));
  return (
    <View style={style}>
      <Animated.View pointerEvents="none" style={[st.glow, a]} />
      {children}
    </View>
  );
}

const st = StyleSheet.create({
  panel: { flex: 1, paddingHorizontal: 18, paddingTop: 18, gap: 12, overflow: 'hidden' },
  big: { fontFamily: FONT.black, color: C.ink },
  main: { width: 84, height: 84, borderRadius: 42, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  kg: { width: 44, height: 40, borderRadius: 14, backgroundColor: C.card2, alignItems: 'center', justifyContent: 'center' },
  coach: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.gold, borderRadius: 18, padding: 12 },
  target: { borderWidth: 5, borderColor: C.gold, borderRadius: 24 },
  glow: { position: 'absolute', left: -6, right: -6, top: -6, bottom: -6, borderRadius: 48, borderWidth: 4, borderColor: C.gold },
  cheer: { alignSelf: 'center', fontFamily: FONT.black, fontSize: 28, color: C.gold },
  over: { backgroundColor: 'rgba(8,10,28,0.82)', alignItems: 'center', justifyContent: 'center', padding: 22 },
  ask: { width: '100%', maxWidth: 420, backgroundColor: C.card, borderRadius: 28, padding: 22, gap: 12 },
});

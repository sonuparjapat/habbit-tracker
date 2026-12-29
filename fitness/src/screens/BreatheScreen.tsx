import { useKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from 'react-native-reanimated';
import { Btn, Chip, Choice, Page, T, Wrap } from '../components/ui';
import { hush, play, playSong, say, vibrate } from '../sound';
import { getSave, update } from '../store';
import { C, KIND } from '../theme';

type Beat = { say: 'Breathe in' | 'Hold' | 'Breathe out'; secs: number };
const WAYS: { id: string; name: string; sub: string; beats: Beat[] }[] = [
  { id: 'even', name: 'Even breath', sub: 'In 4, out 4. The easiest start', beats: [{ say: 'Breathe in', secs: 4 }, { say: 'Breathe out', secs: 4 }] },
  { id: 'long', name: 'Long exhale', sub: 'In 4, out 6. Good before sleep', beats: [{ say: 'Breathe in', secs: 4 }, { say: 'Breathe out', secs: 6 }] },
  { id: 'box', name: 'Box breath', sub: 'In 4, hold 4, out 4, hold 4. For focus', beats: [{ say: 'Breathe in', secs: 4 }, { say: 'Hold', secs: 4 }, { say: 'Breathe out', secs: 4 }, { say: 'Hold', secs: 4 }] },
];
export function BreatheScreen({ back }: { back: () => void }) {
  const [way, setWay] = useState(WAYS[0]);
  const [min, setMin] = useState(2);
  const [on, setOn] = useState<'off' | 'on' | 'done'>('off');
  const k = KIND.breathe;
  if (on === 'on') return <Session beats={way.beats} minutes={min} onEnd={(finished) => { if (finished) update({ breaths: getSave().breaths + 1 }); setOn(finished ? 'done' : 'off'); }} />;
  return (
    <Page title="Breathe" onBack={back}>
      <Text style={T.body}>{on === 'done' ? 'Well done. Notice how you feel now.' : 'Sit or lie down, let your shoulders drop, and follow the circle.'}</Text>
      {WAYS.map((w) => <Choice key={w.id} icon="weather-windy" title={w.name} sub={w.sub} on={way.id === w.id} onPress={() => setWay(w)} />)}
      <Wrap>{[1, 2, 3, 5].map((n) => <Chip key={n} text={`${n} min`} on={min === n} onPress={() => setMin(n)} />)}</Wrap>
      <Btn title={on === 'done' ? 'Again' : 'Begin'} icon="play" from={k.from} to={k.to} onPress={() => setOn('on')} />
      <Text style={T.small}>Breathe gently and never force it. Stop and breathe normally if you feel dizzy.</Text>
    </Page>
  );
}
function Session({ beats, minutes, onEnd }: { beats: Beat[]; minutes: number; onEnd: (finished: boolean) => void }) {
  useKeepAwake();
  const { width, height } = useWindowDimensions(), size = Math.min(width * 0.78, height * 0.46), calm = useReducedMotion();
  const loop = beats.reduce((a, b) => a + b.secs, 0), rounds = Math.max(1, Math.round((minutes * 60) / loop));
  const [at, setAt] = useState({ round: 0, beat: 0, left: beats[0].secs });
  const grow = useSharedValue(0.45), over = useRef(onEnd);
  useEffect(() => {
    over.current = onEnd;
  });
  useEffect(() => {
    playSong('calm');
    return () => {
      playSong(null);
      hush();
    };
  }, []);
  const b = beats[at.beat];
  useEffect(() => {
    // a new part of the breath begins
    play('breath');
    vibrate.soft();
    say(b.say);
    if (b.say !== 'Hold') grow.value = withTiming(b.say === 'Breathe in' ? 1 : 0.45, { duration: b.secs * 1000, easing: Easing.inOut(Easing.quad) });
  }, [at.round, at.beat, b, grow]);
  useEffect(() => {
    const id = setTimeout(() => {
      if (at.left > 1) return setAt({ ...at, left: at.left - 1 });
      const beat = (at.beat + 1) % beats.length, round = at.round + (beat === 0 ? 1 : 0);
      if (round >= rounds) return over.current(true);
      setAt({ round, beat, left: beats[beat].secs });
    }, 1000);
    return () => clearTimeout(id);
  }, [at, beats, rounds]);
  const ball = useAnimatedStyle(() => ({ transform: [{ scale: calm ? 0.8 : grow.value }] }));
  const halo = useAnimatedStyle(() => ({ transform: [{ scale: calm ? 0.9 : 0.25 + grow.value * 0.85 }], opacity: 0.1 + grow.value * 0.2 }));
  return (
    <Page title="Breathe" onBack={() => onEnd(false)}>
      <View style={{ height: height * 0.62, alignItems: 'center', justifyContent: 'center' }}>
        <Animated.View style={[st.ball, { width: size, height: size, borderRadius: size / 2, backgroundColor: '#A9B8FF' }, halo]} />
        <Animated.View style={[st.ball, { width: size, height: size, borderRadius: size / 2, backgroundColor: '#5CC4FF' }, ball]} />
        <Text style={[T.big, { color: C.dark, fontSize: 60, lineHeight: 66 }]}>{at.left}</Text>
        <Text style={[T.h2, { color: C.ink, position: 'absolute', bottom: 0 }]} accessibilityLiveRegion="polite">{b.say}</Text>
      </View>
      <Text style={[T.body, { textAlign: 'center' }]}>Breath {at.round + 1} of {rounds}</Text>
      <Btn quiet title="Stop" onPress={() => onEnd(false)} />
    </Page>
  );
}
const st = StyleSheet.create({ ball: { position: 'absolute' } });

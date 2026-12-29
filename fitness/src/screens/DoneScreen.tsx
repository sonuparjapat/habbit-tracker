import { useEffect, useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown, useReducedMotion } from 'react-native-reanimated';
import { Confetti } from '../components/Confetti';
import { TrainerView } from '../components/TrainerView';
import { Btn, Card, Chip, Icon, Page, Row, T } from '../components/ui';
import { pointsOf, type Badge, type Log } from '../engine/progress';
import type { Level } from '../engine/workouts';
import { play, say, vibrate } from '../sound';
import { nudge, update, useSave } from '../store';
import { C, KIND } from '../theme';
import { moveOf } from '../trainer/library';

/** The party after a workout. */
export function DoneScreen({ log, streak, won, onHome, onBuild }: { log: Log; streak: number; won: Badge[]; onHome: () => void; onBuild: () => void }) {
  const s = useSave(), { width } = useWindowDimensions(), W = Math.min(width, 720) - 32, calm = useReducedMotion(), k = KIND[log.section];
  const [felt, setFelt] = useState<string | null>(null);
  useEffect(() => {
    play('win');
    vibrate.win();
    say(log.full ? 'Workout complete. Well done!' : 'Good work today.');
    const id = won.length ? setTimeout(() => play('badge'), 1500) : undefined;
    return () => clearTimeout(id);
  }, [log, won]);
  const mine = log.id.includes('mine-');
  const feel = (word: string, by: number) => {
    setFelt(word);
    if (by && mine) nudge(by);
    else if (by) update({ level: Math.max(1, Math.min(3, s.level + by)) as Level });
  };
  const inn = (i: number) => (calm ? undefined : FadeInDown.delay(250 + i * 140).springify());
  return (
    <View style={{ flex: 1 }}>
      <Page>
        <View style={{ borderRadius: 28, overflow: 'hidden' }}><TrainerView move={moveOf('jack')} trainer={s.trainer} width={W} height={Math.min(270, W * 0.7)} room={log.section} muscles={log.muscles} /></View>
        <Animated.View entering={inn(0)}><Text style={[T.big, { textAlign: 'center' }]}>{log.full ? 'You did it!' : 'Good work!'}</Text><Text style={[T.body, { textAlign: 'center' }]}>{log.name}</Text></Animated.View>
        <Animated.View entering={inn(1)}>
          <Row>
            {[['clock-outline', `${log.mins}`, log.mins === 1 ? 'minute' : 'minutes'], ['check-bold', `${log.moves}`, 'exercises'], ['fire', `${streak}`, 'streak'], ['star', `+${pointsOf(log)}`, 'points']].map(([icon, n, text]) => (
              <View key={icon} style={{ flex: 1, backgroundColor: C.card, borderRadius: 20, paddingVertical: 12, alignItems: 'center' }}>
                <Icon name={icon} color={k.from} />
                <Text style={T.h2} numberOfLines={1} adjustsFontSizeToFit>{n}</Text>
                <Text style={[T.small, { fontSize: 12 }]} numberOfLines={1} adjustsFontSizeToFit>{text}</Text>
              </View>
            ))}
          </Row>
        </Animated.View>
        {won.map((b, i) => (
          <Animated.View key={b.id} entering={inn(2 + i)}>
            <Card style={{ flexDirection: 'row', alignItems: 'center', borderColor: C.gold, borderWidth: 2 }}>
              <View style={{ width: 54, height: 54, borderRadius: 27, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' }}><Text style={[T.h2, { color: C.dark }]}>{b.icon}</Text></View>
              <View style={{ flex: 1 }}><Text style={T.h2}>{b.name}</Text><Text style={T.small}>New badge: {b.what.toLowerCase()}</Text></View>
            </Card>
          </Animated.View>
        ))}
        {log.id === 'first' ? (
          <Card><Text style={T.h3}>That is all there is to it.</Text><Text style={T.body}>Now tell us your goal and your free days, and get a week made for you. It takes half a minute.</Text><Btn title="Build my plan" icon="target" onPress={onBuild} /></Card>
        ) : (
          <Card>
            <Text style={T.h3}>{felt ? (felt === 'Just right' ? 'Perfect. We keep it like this.' : felt === 'Too easy' ? log.section === 'gym' ? 'Got it. A little more next time, and take the next heavier weight.' : 'Got it. The next plan workouts will ask more.' : 'Got it. The next plan workouts will be gentler.') : 'How did it feel?'}</Text>
            {felt ? null : <Row style={{ flexWrap: 'wrap' }}><Chip text="Too easy" on={false} onPress={() => feel('Too easy', 1)} /><Chip text="Just right" on={false} onPress={() => feel('Just right', 0)} /><Chip text="Too hard" on={false} onPress={() => feel('Too hard', -1)} /></Row>}
          </Card>
        )}
        <Btn quiet={log.id === 'first'} title="Done" icon="check-bold" from={k.from} to={k.to} onPress={onHome} />
      </Page>
      {calm ? null : <Confetti />}
    </View>
  );
}

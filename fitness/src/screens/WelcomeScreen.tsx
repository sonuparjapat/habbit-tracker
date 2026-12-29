import { useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { TrainerView } from '../components/TrainerView';
import { Btn, Card, Choice, Icon, Page, Row, T } from '../components/ui';
import { LEVELS, TOOLS, type Level } from '../engine/workouts';
import { update, useSave } from '../store';
import { C } from '../theme';
import { moveOf } from '../trainer/library';
import { PickTrainer, SAFETY } from './SettingsScreen';

const ASK = ['A heart problem, chest pain or high blood pressure', 'Dizziness or fainting in the last year', 'An injury, or joint or back pain that exercise makes worse', 'Pregnant, or gave birth in the last months', 'A doctor told me to be careful with exercise'];
const SUBS = ['I am new, or coming back after a break', 'I move once or twice a week', 'I train often and want it hard'];

/** The first minutes: meet the trainer, say who you are, check your safety. Four short pages. */
export function WelcomeScreen({ onStart, onLook }: { onStart: () => void; onLook: () => void }) {
  const s = useSave(), { width, height } = useWindowDimensions(), W = Math.min(width, 720) - 32;
  const [page, setPage] = useState(0);
  const [health, setHealth] = useState<'fine' | 'careful' | null>(null);
  const [agree, setAgree] = useState(false);
  const next = () => setPage(page + 1);
  const dots = (
    <Row style={{ justifyContent: 'center', gap: 7 }}>{[0, 1, 2, 3, 4].map((i) => <View key={i} style={{ width: i === page ? 26 : 9, height: 9, borderRadius: 5, backgroundColor: i === page ? C.accent : 'rgba(255,255,255,0.22)' }} />)}</Row>
  );
  if (page === 0)
    return (
      <Page key="0">
        <View style={{ borderRadius: 32, overflow: 'hidden' }}><TrainerView move={moveOf('jack')} trainer={0} width={W} height={Math.round(Math.min(height * 0.48, W * 1.1))} room="stretch" turnable /></View>
        <Text style={[T.big, { textAlign: 'center' }]}>Hi, I am Maya</Text>
        <Text style={[T.body, { textAlign: 'center' }]}>I show you every exercise in 3D, count with you, and tell you when to rest. Home, gym, yoga and food ideas, all free, all on your phone.</Text>
        <Btn title="Let’s go" icon="arrow-right" onPress={next} />
        {dots}
      </Page>
    );
  if (page === 1)
    return (
      <Page key="1" title="Who trains with you?" onBack={() => setPage(0)}>
        <PickTrainer width={W} />
        <Text style={T.small}>You can change this at any time.</Text>
        <Btn title="Next" icon="arrow-right" onPress={next} />
        {dots}
      </Page>
    );
  if (page === 2)
    return (
      <Page key="2" title="How fit are you today?" onBack={() => setPage(1)}>
        {LEVELS.map((l, i) => <Choice key={l} title={l} sub={SUBS[i]} on={s.level === i + 1} onPress={() => update({ level: (i + 1) as Level })} />)}
        <Text style={T.h2}>What do you have?</Text>
        {TOOLS.map((t) => <Choice key={t.id} title={t.name} sub={t.sub} on={s.tools === t.id} onPress={() => update({ tools: t.id })} />)}
        <Btn title="Next" icon="arrow-right" onPress={next} />
        {dots}
      </Page>
    );
  if (page === 3)
    return (
      <Page key="3" title="First, your safety" onBack={() => setPage(2)}>
        <Text style={T.body}>Is any of this true for you?</Text>
        <Card>{ASK.map((x) => <Row key={x} style={{ alignItems: 'flex-start' }}><Icon name="circle-small" color={C.gold} /><Text style={[T.body, { flex: 1, color: C.ink }]}>{x}</Text></Row>)}</Card>
        <Choice title="No, none of these" on={health === 'fine'} onPress={() => setHealth('fine')} />
        <Choice title="Yes, one or more" on={health === 'careful'} onPress={() => { setHealth('careful'); update({ level: 1 }); }} />
        {health === 'careful' ? <Card style={{ borderColor: C.gold, borderWidth: 2 }}><Text style={[T.body, { color: C.ink }]}>Please talk to a doctor before you train, and show them the exercises in this app. We set your level to Beginner. Your answer is not saved.</Text></Card> : null}
        <Choice title="I am 18 or older" sub="I will stop if something hurts or I feel dizzy" on={agree} onPress={() => setAgree(!agree)} />
        <Text style={T.small}>{SAFETY}</Text>
        <Btn title="Next" icon="arrow-right" onPress={next} disabled={!health || !agree} />
        {dots}
      </Page>
    );
  return (
    <Page key="4" title="Try it now" onBack={() => setPage(3)}>
      <View style={{ borderRadius: 32, overflow: 'hidden' }}><TrainerView move={moveOf('squat')} trainer={s.trainer} width={W} height={Math.round(Math.min(height * 0.42, W))} room="home" /></View>
      <Text style={T.h2}>{health === 'careful' ? 'Have a look around first' : 'Two minutes, three easy moves'}</Text>
      <Text style={T.body}>{health === 'careful' ? 'Explore the exercises, the food ideas and the breathing page. Begin when your doctor agrees.' : 'The coach shows you every button while you do them. You need a little space and nothing else.'}</Text>
      {health === 'careful' ? null : <Btn title="Start my first workout" icon="play" onPress={onStart} />}
      <Btn quiet={health !== 'careful'} title="Look around first" onPress={onLook} />
      {dots}
    </Page>
  );
}

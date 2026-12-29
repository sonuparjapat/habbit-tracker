import { useState } from 'react';
import { Linking, Switch, Text, useWindowDimensions, View } from 'react-native';
import { TrainerView } from '../components/TrainerView';
import { Btn, Card, Chip, Page, Row, T, Tap, Wrap } from '../components/ui';
import { FIRST, LEVELS, TOOLS, type Level } from '../engine/workouts';
import type { Go } from '../nav';
import { setReminder } from '../reminders';
import { say, syncMusic } from '../sound';
import { resetAll, update, updateSettings, useSave, type Toggle } from '../store';
import { C } from '../theme';
import { moveOf } from '../trainer/library';
import { TRAINERS } from '../trainer/shape';

export const PRIVACY_URL = 'https://web-five-tau-42.vercel.app/games/fitoga/privacy';
export const SAFETY = 'Fitoga is not a medical device and does not diagnose, treat, cure or prevent any medical condition. It gives general exercise and food ideas for healthy adults. Ask a doctor before you start if you are ill, injured, pregnant, or unsure. Stop at once if you feel pain, dizziness, or trouble breathing.';
const TOGGLES: [Toggle, string, string][] = [
  ['voice', 'Trainer’s voice', 'Counts and tells you what comes next'],
  ['music', 'Music', 'Off if you play your own from another app'],
  ['sound', 'Sounds', 'Beeps for the start, the count and the rest'],
  ['vibration', 'Vibration', 'Feel every repetition'],
];
/** Choose between the two trainers. */
export function PickTrainer({ width }: { width: number }) {
  const s = useSave(), w = (width - 12) / 2;
  return (
    <Row style={{ gap: 12 }}>
      {TRAINERS.map((t, i) => (
        <Tap key={t.name} on={s.trainer === i} label={t.name} onPress={() => update({ trainer: i })} style={{ width: w, borderRadius: 26, overflow: 'hidden', borderWidth: 4, borderColor: s.trainer === i ? C.accent : 'transparent' }}>
          <TrainerView move={moveOf(i ? 'curl' : 'salute')} trainer={i} width={w - 8} height={Math.round(w * 1.15)} room={i ? 'gym' : 'yoga'} muscles={NONE} />
          <Text style={[T.h2, { textAlign: 'center', paddingVertical: 8, backgroundColor: C.card }]}>{t.name}</Text>
        </Tap>
      ))}
    </Row>
  );
}
const NONE: never[] = [];

export function SettingsScreen({ go, back }: { go: Go; back: () => void }) {
  const s = useSave(), { settings } = s, { width } = useWindowDimensions(), W = Math.min(width, 720) - 32;
  const [refused, setRefused] = useState(false);
  const [sure, setSure] = useState(false);
  const remind = async (time: string | null) => {
    const ok = await setReminder(time, [0, 1, 2, 3, 4, 5, 6].map((d) => s.my?.days[d]?.name ?? ''));
    setRefused(!ok);
    updateSettings({ reminder: ok ? time : null });
  };
  return (
    <Page title="Settings" onBack={back}>
      <Text style={T.h2}>Your trainer</Text>
      <PickTrainer width={W} />
      <Card>
        {TOGGLES.map(([id, name, sub]) => (
          <Row key={id}>
            <View style={{ flex: 1 }}><Text style={T.h3}>{name}</Text><Text style={T.small}>{sub}</Text></View>
            <Switch
              accessibilityLabel={name}
              value={settings[id]}
              onValueChange={(v) => {
                updateSettings({ [id]: v });
                if (id === 'music') syncMusic();
                if (id === 'voice' && v) say('Hello! I will count with you.');
              }}
              trackColor={{ true: C.accent, false: '#4A5490' }}
              thumbColor="#FFFFFF"
            />
          </Row>
        ))}
      </Card>
      <Card>
        <Text style={T.h3}>Your level</Text>
        <Wrap>{LEVELS.map((l, i) => <Chip key={l} text={l} on={s.level === i + 1} onPress={() => update({ level: (i + 1) as Level })} />)}</Wrap>
        <Text style={T.h3}>Your equipment</Text>
        <Wrap>{TOOLS.map((t) => <Chip key={t.id} text={t.name} on={s.tools === t.id} onPress={() => update({ tools: t.id })} />)}</Wrap>
        <Text style={T.h3}>Days a week</Text>
        <Wrap>{[2, 3, 4, 5, 6].map((n) => <Chip key={n} text={`${n}`} on={s.goal === n} onPress={() => update({ goal: n })} />)}</Wrap>
        <Text style={T.h3}>Screen during a workout</Text>
        <Wrap><Chip text="Upright" icon="cellphone" on={settings.screen === 'upright'} onPress={() => updateSettings({ screen: 'upright' })} /><Chip text="Sideways" icon="phone-rotate-landscape" on={settings.screen === 'sideways'} onPress={() => updateSettings({ screen: 'sideways' })} /></Wrap>
      </Card>
      <Card>
        <Text style={T.h3}>Daily reminder</Text>
        <Wrap>
          <Chip text="Off" on={!settings.reminder} onPress={() => remind(null)} />
          {['06:30', '08:00', '12:30', '17:30', '19:00', '21:00'].map((t) => <Chip key={t} text={t} on={settings.reminder === t} onPress={() => remind(t)} />)}
        </Wrap>
        {refused ? <Text style={[T.small, { color: C.gold }]}>The phone does not allow notifications for this app. You can allow them in the phone’s settings.</Text> : null}
      </Card>
      <Btn quiet title="Show me how it works" icon="school" onPress={() => go({ name: 'player', workout: FIRST, coach: true })} />
      <Card>
        <Text style={T.h3}>Your safety</Text>
        <Text style={T.small}>{SAFETY}</Text>
        <Text style={T.h3}>Your data</Text>
        <Text style={T.small}>Everything stays on this phone, also your habits and body numbers. No account, nothing is sent anywhere. If you remove the app, your data is gone too.</Text>
        <Tap onPress={() => Linking.openURL(PRIVACY_URL).catch(() => {})} label="Privacy policy"><Text style={[T.body, { color: C.water, textDecorationLine: 'underline' }]}>Privacy policy</Text></Tap>
      </Card>
      {sure ? (
        <Card>
          <Text style={T.body}>This removes your workouts, plans, habits, numbers, badges and food choices from this phone. It cannot be undone.</Text>
          <Btn title="Yes, delete everything" onPress={() => { setReminder(null); resetAll(); updateSettings({ reminder: null }); back(); }} />
          <Btn quiet title="Keep it" onPress={() => setSure(false)} />
        </Card>
      ) : <Btn quiet title="Delete my data" icon="delete-outline" onPress={() => setSure(true)} />}
    </Page>
  );
}

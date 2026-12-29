import { LinearGradient } from 'expo-linear-gradient';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { MoveFinder } from '../components/MoveFinder';
import { WorkoutRow } from '../components/parts';
import { Btn, Chip, Icon, Page, Row, T, Tap } from '../components/ui';
import { PLANS, TOOLS, WORKOUTS, type Plan } from '../engine/workouts';
import type { Go } from '../nav';
import { useSave } from '../store';
import { C, FONT, KIND } from '../theme';
import type { Section } from '../trainer/moves';

const SECTIONS: (Section | 'all')[] = ['all', 'home', 'gym', 'yoga', 'stretch'];
export function TrainScreen({ go }: { go: Go }) {
  const s = useSave();
  const [view, setView] = useState<'workouts' | 'moves'>('workouts');
  const [kind, setKind] = useState<Section | 'all'>('all');
  return (
    <Page bottom={110}>
      <Text style={T.h1} accessibilityRole="header">Train</Text>
      <Row style={{ backgroundColor: C.card, borderRadius: 24, padding: 4, gap: 0 }}>
        {(['workouts', 'moves'] as const).map((v) => (
          <Tap key={v} on={view === v} label={v === 'workouts' ? 'Workouts' : 'Exercises'} onPress={() => setView(v)} style={{ flex: 1, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', backgroundColor: view === v ? C.accent : 'transparent' }}>
            <Text style={{ fontFamily: FONT.bold, fontSize: 16, color: view === v ? C.dark : C.soft }}>{v === 'workouts' ? 'Workouts' : 'Exercises'}</Text>
          </Tap>
        ))}
      </Row>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16 }}>
        {SECTIONS.map((x) => (
          <Chip key={x} text={x === 'all' ? 'All' : KIND[x].name} icon={x === 'all' ? undefined : KIND[x].icon} on={kind === x} onPress={() => setKind(x)} />
        ))}
      </ScrollView>
      {view === 'workouts' ? (
        <>
          <Btn title={s.my ? 'My plan' : 'Build my plan'} icon="target" onPress={() => go({ name: s.my ? 'my' : 'build' })} />
          <Btn quiet title="Make me a workout" icon="dice-multiple" onPress={() => go({ name: 'maker' })} />
          <Text style={T.h2}>30-day plans</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ gap: 12, paddingHorizontal: 16 }}>
            {PLANS.filter((p) => kind === 'all' || p.section === kind).map((p) => (
              <PlanCard key={p.id} p={p} width={210} mine={s.plan?.id === p.id ? s.plan.done.length : undefined} onPress={() => go({ name: 'plan', id: p.id })} />
            ))}
          </ScrollView>
          {(kind === 'all' ? (['home', 'gym', 'yoga', 'stretch'] as Section[]) : [kind]).map((x) => (
            <View key={x} style={{ gap: 10 }}>
              <Text style={T.h2}>{KIND[x].name}</Text>
              {WORKOUTS.filter((w) => w.section === x).map((w) => (
                <WorkoutRow key={w.id} w={w} onPress={() => go({ name: 'workout', workout: w })} />
              ))}
            </View>
          ))}
        </>
      ) : (
        <>
          <MoveFinder kind={kind} onMove={(id) => go({ name: 'move', id })} />
        </>
      )}
    </Page>
  );
}
function PlanCard({ p, width, mine, onPress }: { p: Plan; width?: number; mine?: number; onPress: () => void }) {
  const k = KIND[p.section];
  return (
    <Tap onPress={onPress} label={p.name} style={{ width, minHeight: 150, borderRadius: 26, overflow: 'hidden', padding: 16, justifyContent: 'space-between' }}>
      <LinearGradient colors={[k.from, k.to]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <Row style={{ justifyContent: 'space-between' }}>
        <Icon name={k.icon} size={34} color={C.dark} />
        {mine !== undefined ? <Text style={st.mine}>{mine} of 30</Text> : null}
      </Row>
      <View>
        <Text style={{ fontFamily: FONT.black, fontSize: 22, color: C.dark }}>{p.name}</Text>
        <Text style={{ fontFamily: FONT.semi, fontSize: 15, color: C.dark }}>{p.sub}</Text>
        <Text style={{ fontFamily: FONT.semi, fontSize: 14, color: C.dark }}>{TOOLS.find((t) => t.id === p.tools)!.name}</Text>
      </View>
    </Tap>
  );
}
export function PlansScreen({ go, back }: { go: Go; back: () => void }) {
  const s = useSave();
  return (
    <Page title="30-day plans" onBack={back}>
      <Text style={T.body}>Every plan starts easy and brings new exercises. Rest days are built in, and every tenth day is a challenge.</Text>
      {PLANS.map((p) => (
        <PlanCard key={p.id} p={p} mine={s.plan?.id === p.id ? s.plan.done.length : undefined} onPress={() => go({ name: 'plan', id: p.id })} />
      ))}
    </Page>
  );
}
const st = StyleSheet.create({
  mine: { fontFamily: FONT.bold, fontSize: 14, color: C.ink, backgroundColor: C.dark, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4, overflow: 'hidden' },
});

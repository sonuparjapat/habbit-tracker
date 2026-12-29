import { useState } from 'react';
import { Text, useWindowDimensions, View } from 'react-native';
import { Plate } from '../components/TrainerView';
import { Btn, Card, Chip, Choice, Icon, IconBtn, Page, Row, T, Tap, Wrap } from '../components/ui';
import { dayMeals, DIETS, GLASSES, HAND, SLOTS, TIPS, type Slot, type Taste } from '../engine/food';
import { dayKey } from '../engine/progress';
import { drink, foodToday, swapMeal, tickMeal, update, useSave } from '../store';
import { C, FONT, KIND } from '../theme';

const FROM: { id: Taste['from']; name: string }[] = [{ id: 'both', name: 'Both' }, { id: 'India', name: 'Indian' }, { id: 'World', name: 'Worldwide' }];
export function FoodScreen() {
  const s = useSave();
  const [asking, setAsking] = useState(false);
  if (!s.taste || asking) return <TasteScreen start={s.taste} onDone={(taste) => { update({ taste, food: { ...foodToday(s), swaps: {} } }); setAsking(false); }} />;
  return <Day taste={s.taste} onTaste={() => setAsking(true)} />;
}
function TasteScreen({ start, onDone }: { start: Taste | null; onDone: (t: Taste) => void }) {
  const [t, setT] = useState<Taste>(start ?? { diet: 'all', jain: false, from: 'both' });
  const canJain = t.diet === 'veg' || t.diet === 'vegan';
  return (
    <Page bottom={110}>
      <Text style={T.h1} accessibilityRole="header">What do you eat?</Text>
      <Text style={T.body}>You get simple ideas for every meal. No counting, no forbidden food.</Text>
      {DIETS.map((d) => <Choice key={d.id} title={d.name} sub={d.sub} on={t.diet === d.id} onPress={() => setT({ ...t, diet: d.id, jain: t.jain && (d.id === 'veg' || d.id === 'vegan') })} />)}
      {canJain ? <Choice title="Jain food" sub="No onion, garlic or root vegetables" on={t.jain} onPress={() => setT({ ...t, jain: !t.jain })} /> : null}
      <Text style={T.h3}>Which kitchen?</Text>
      <Wrap>{FROM.map((f) => <Chip key={f.id} text={f.name} on={t.from === f.id} onPress={() => setT({ ...t, from: f.id })} />)}</Wrap>
      <Btn title="Show my meals" icon="silverware-fork-knife" from={KIND.food.from} to={KIND.food.to} onPress={() => onDone(t)} />
    </Page>
  );
}
function Day({ taste, onTaste }: { taste: Taste; onTaste: () => void }) {
  const s = useSave(), food = foodToday(s), meals = dayMeals(dayKey(), taste, food.swaps), { width } = useWindowDimensions();
  const hour = new Date().getHours();
  const [slot, setSlot] = useState<Slot>(hour < 11 ? 'breakfast' : hour < 16 ? 'lunch' : hour < 18 ? 'snack' : 'dinner');
  const m = meals[slot], size = Math.min(230, width * 0.52), ate = food.ate.includes(slot);
  return (
    <Page bottom={110}>
      <Row>
        <Text style={[T.h1, { flex: 1 }]} accessibilityRole="header">Eat well</Text>
        <IconBtn icon="tune-variant" label="Change what I eat" onPress={onTaste} />
      </Row>
      <Row style={{ gap: 6 }}>
        {SLOTS.map((x) => {
          const on = slot === x.id, done = food.ate.includes(x.id);
          return (
            <Tap key={x.id} on={on} label={`${x.name}${done ? ', eaten' : ''}`} onPress={() => setSlot(x.id)} style={{ flex: 1, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: on ? KIND.food.from : C.card }}>
              <Icon name={done ? 'check-circle' : { breakfast: 'weather-sunset-up', lunch: 'white-balance-sunny', snack: 'fruit-cherries', dinner: 'weather-night' }[x.id]} size={20} color={on ? C.dark : done ? C.good : C.soft} />
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontFamily: FONT.semi, fontSize: 13, color: on ? C.dark : C.soft }}>{x.name}</Text>
            </Tap>
          );
        })}
      </Row>
      <Card style={{ alignItems: 'center' }}>
        <Plate size={size} lit={m.parts} />
        <Text style={[T.h1, { textAlign: 'center' }]}>{m.name}</Text>
        <Text style={[T.body, { color: C.ink, textAlign: 'center' }]}>{m.plate}</Text>
        <Text style={[T.body, { textAlign: 'center' }]}>{m.how}</Text>
        <Row style={{ alignSelf: 'stretch' }}>
          <View style={{ flex: 1 }}><Btn quiet title="Swap" icon="swap-horizontal" onPress={() => swapMeal(slot)} /></View>
          <View style={{ flex: 1.3 }}><Btn title={ate ? 'Eaten' : 'I ate this'} icon={ate ? 'check-circle' : 'check'} from={KIND.food.from} to={KIND.food.to} onPress={() => tickMeal(slot)} /></View>
        </Row>
      </Card>
      <Card>
        <Row>
          <Text style={[T.h3, { flex: 1 }]}>Water, {food.water} of {GLASSES} glasses</Text>
          <IconBtn icon="minus" label="One glass less" onPress={() => drink(-1)} disabled={!food.water} />
          <IconBtn icon="plus" label="One more glass" onPress={() => drink(1)} />
        </Row>
        <Row style={{ justifyContent: 'space-between', gap: 2 }}>
          {Array.from({ length: GLASSES }, (_, i) => <Icon key={i} name={i < food.water ? 'cup-water' : 'cup-outline'} size={32} color={i < food.water ? C.water : 'rgba(255,255,255,0.25)'} />)}
        </Row>
      </Card>
      <Card>
        <Text style={T.h2}>Your hand is the measure</Text>
        {HAND.map((h) => (
          <Row key={h.part}>
            <View style={{ width: 18, height: 18, borderRadius: 9, backgroundColor: h.color }} />
            <View style={{ flex: 1 }}><Text style={T.h3}>{h.name}</Text><Text style={T.small}>{h.size}</Text></View>
          </Row>
        ))}
      </Card>
      <Card>
        <Text style={T.h2}>Good habits</Text>
        {TIPS.map((x) => <Row key={x} style={{ alignItems: 'flex-start' }}><Icon name="leaf" size={20} color={C.good} /><Text style={[T.body, { flex: 1 }]}>{x}</Text></Row>)}
      </Card>
      <Text style={T.small}>These are general ideas for healthy adults, not a medical diet. If you have an allergy, an illness, or you are pregnant, ask a doctor or dietitian what is right for you. The amount you need depends on your body, so eat until you are pleasantly full.</Text>
    </Page>
  );
}

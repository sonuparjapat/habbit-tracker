/**
 * Food ideas with the "plate" method: half vegetables and fruit, a quarter whole grains, a quarter protein.
 * It follows the WHO healthy-diet advice and India's "My Plate for the Day" in general words.
 * No calories and no promises: portions are shown with your own hand.
 */
import { dice } from './workouts.ts';

export type Diet = 'vegan' | 'veg' | 'egg' | 'all';
export type Slot = 'breakfast' | 'lunch' | 'snack' | 'dinner';
export type Part = 'plants' | 'protein' | 'grain' | 'dairy' | 'fat';
export type Meal = {
  id: string; name: string; slot: Slot[]; diet: Diet; from: 'India' | 'World';
  jain?: boolean; // no onion, garlic or root vegetables needed
  parts: Part[]; plate: string; // what is on the plate, comma by comma
  how: string; // one line on how to make it
};
export const DIETS: { id: Diet; name: string; sub: string }[] = [
  { id: 'all', name: 'I eat everything', sub: 'Meat, fish, eggs and plants' },
  { id: 'egg', name: 'Vegetarian + eggs', sub: 'No meat or fish' },
  { id: 'veg', name: 'Vegetarian', sub: 'With milk, no eggs' },
  { id: 'vegan', name: 'Vegan', sub: 'Only plants' },
];
export const SLOTS: { id: Slot; name: string; when: string }[] = [
  { id: 'breakfast', name: 'Breakfast', when: 'Morning' },
  { id: 'lunch', name: 'Lunch', when: 'Midday' },
  { id: 'snack', name: 'Snack', when: 'Afternoon' },
  { id: 'dinner', name: 'Dinner', when: 'Evening' },
];
const P: Record<string, Part> = { v: 'plants', p: 'protein', g: 'grain', d: 'dairy', f: 'fat' };
const m = (id: string, name: string, slot: string, diet: Diet, from: 'India' | 'World', parts: string, plate: string, how: string, jain = false): Meal =>
  ({ id, name, slot: slot.split(' ') as Slot[], diet, from, parts: parts.split('').map((x) => P[x]), plate, how, ...(jain ? { jain } : {}) });

export const MEALS: Meal[] = [
  // breakfast
  m('poha', 'Vegetable poha', 'breakfast', 'vegan', 'India', 'gvp', 'Flattened rice, peas, peanuts, lemon', 'Rinse the poha, toss it with peas, peanuts, turmeric and lemon.', true),
  m('moongchilla', 'Moong dal chilla', 'breakfast dinner', 'vegan', 'India', 'pvg', 'Lentil pancakes, tomato, green chutney', 'Soak and blend moong dal, spread thin and cook with little oil.', true),
  m('idli', 'Idli with sambar', 'breakfast', 'vegan', 'India', 'gpv', 'Steamed idli, lentil sambar, coconut chutney', 'Steam the batter and add plenty of vegetables to the sambar.'),
  m('upma', 'Vegetable upma', 'breakfast', 'vegan', 'India', 'gv', 'Semolina, beans, peas, curry leaves', 'Roast the semolina, then cook it with as many vegetables as grain.', true),
  m('dahifruit', 'Curd, fruit and seeds', 'breakfast snack', 'veg', 'India', 'dvf', 'Plain curd, fruit in season, pumpkin seeds', 'Cut the fruit into plain curd. No sugar needed.', true),
  m('besan', 'Besan toast', 'breakfast', 'vegan', 'India', 'pgv', 'Whole-wheat bread, gram flour, tomato, coriander', 'Dip the bread in spiced besan batter with chopped vegetables and pan-cook.', true),
  m('paratha', 'Methi paratha and curd', 'breakfast', 'veg', 'India', 'gvd', 'Whole-wheat flatbread, fenugreek leaves, curd', 'Knead chopped methi into the dough and cook with a few drops of oil.', true),
  m('ragi', 'Ragi porridge', 'breakfast', 'veg', 'India', 'gdv', 'Finger millet, milk, banana', 'Cook ragi flour in milk and sweeten it with mashed banana.', true),
  m('anda', 'Egg bhurji with roti', 'breakfast dinner', 'egg', 'India', 'pgv', 'Scrambled eggs, tomato, onion, whole-wheat roti', 'Cook more tomato and onion than egg, then add coriander.'),
  m('oats', 'Oats with fruit and nuts', 'breakfast', 'vegan', 'World', 'gvf', 'Rolled oats, apple or berries, walnuts', 'Cook the oats in water or any milk and top with fruit.', true),
  m('overnight', 'Overnight oats', 'breakfast', 'veg', 'World', 'gdv', 'Oats, yogurt, chia seeds, fruit', 'Mix it in the evening, leave it in the fridge, eat it cold.', true),
  m('avotoast', 'Bean and avocado toast', 'breakfast', 'vegan', 'World', 'gpvf', 'Wholegrain toast, mashed beans, avocado, lemon', 'Mash beans with lemon and pepper, spread, top with avocado.', true),
  m('eggs', 'Eggs, spinach and toast', 'breakfast', 'egg', 'World', 'pvg', 'Two eggs, spinach, wholegrain toast', 'Wilt a big handful of spinach and cook the eggs next to it.', true),
  m('shakshuka', 'Shakshuka', 'breakfast dinner', 'egg', 'World', 'pvg', 'Eggs in tomato and pepper sauce, bread', 'Simmer tomatoes and peppers, make small wells, crack the eggs in.'),
  m('tofuscramble', 'Tofu scramble', 'breakfast', 'vegan', 'World', 'pvg', 'Crumbled tofu, peppers, spinach, toast', 'Crumble the tofu into a hot pan with turmeric and vegetables.', true),
  // lunch and dinner, India
  m('dalrice', 'Dal, rice and sabzi', 'lunch dinner', 'vegan', 'India', 'pgv', 'Lentils, brown or plain rice, green beans, salad', 'Make vegetables half of the plate and rice a quarter.', true),
  m('rajma', 'Rajma chawal', 'lunch', 'vegan', 'India', 'pgv', 'Kidney beans, rice, cucumber and tomato salad', 'Soak the beans overnight and cook them until soft.'),
  m('chole', 'Chole with roti', 'lunch dinner', 'vegan', 'India', 'pgv', 'Chickpeas, whole-wheat roti, onion salad', 'Simmer chickpeas with tomato and spices and go easy on the oil.'),
  m('palakpaneer', 'Palak paneer with roti', 'lunch dinner', 'veg', 'India', 'pvgd', 'Spinach, paneer, whole-wheat roti, salad', 'Blend the cooked spinach and add the paneer at the end.', true),
  m('khichdi', 'Vegetable khichdi', 'lunch dinner', 'vegan', 'India', 'gpv', 'Rice and moong dal, peas, pumpkin, curd if you like', 'Cook everything in one pot, soft and light.', true),
  m('sambarrice', 'Sambar rice', 'lunch', 'vegan', 'India', 'pgv', 'Rice, toor dal, drumstick, okra, beans', 'Put in at least three vegetables.'),
  m('millet', 'Bajra roti and greens', 'lunch dinner', 'vegan', 'India', 'gvp', 'Millet flatbread, leafy greens, moong dal', 'Press the bajra dough by hand and cook the greens quickly.', true),
  m('lobia', 'Lobia curry and rice', 'lunch dinner', 'vegan', 'India', 'pgv', 'Black-eyed beans, rice, cabbage salad', 'Lobia cooks fast: 20 minutes in a pressure cooker.', true),
  m('eggcurry', 'Egg curry and rice', 'lunch dinner', 'egg', 'India', 'pgv', 'Boiled eggs, tomato gravy, rice, beans', 'Simmer boiled eggs in a thick tomato gravy.'),
  m('chickencurry', 'Home chicken curry', 'lunch dinner', 'all', 'India', 'pgv', 'Chicken, tomato gravy, roti, salad', 'Use little oil and let the onions and tomatoes make the gravy.'),
  m('fishcurry', 'Fish curry and rice', 'lunch dinner', 'all', 'India', 'pgv', 'Fish, light coconut gravy, rice, greens', 'Add the fish last: it needs only a few minutes.'),
  m('tandoori', 'Tandoori chicken and salad', 'dinner', 'all', 'India', 'pvg', 'Grilled chicken, big salad, one roti', 'Marinate in curd and spices, then grill or bake.'),
  m('tikka', 'Paneer tikka and salad', 'dinner', 'veg', 'India', 'pvd', 'Grilled paneer, peppers, mint chutney, salad', 'Skewer paneer with peppers and grill until golden.', true),
  // lunch and dinner, world
  m('buddha', 'Rainbow grain bowl', 'lunch dinner', 'vegan', 'World', 'gvpf', 'Brown rice or quinoa, chickpeas, five colours of vegetables', 'Fill half of the bowl with vegetables, then add grain and beans.', true),
  m('lentilsoup', 'Lentil soup and bread', 'lunch dinner', 'vegan', 'World', 'pvg', 'Red lentils, tomato, pumpkin, wholegrain bread', 'Boil everything together for 25 minutes and blend half of it.', true),
  m('beantacos', 'Bean tacos', 'lunch dinner', 'vegan', 'World', 'pgv', 'Corn tortillas, black beans, salsa, cabbage', 'Warm the beans with cumin and pile on the crunchy cabbage.'),
  m('pasta', 'Tomato and bean pasta', 'lunch dinner', 'vegan', 'World', 'gpv', 'Wholewheat pasta, white beans, tomato, basil', 'Use as much sauce and vegetables as pasta.'),
  m('greek', 'Greek salad and hummus', 'lunch', 'veg', 'World', 'vpdg', 'Cucumber, tomato, olives, feta, hummus, pita', 'Chop it big, add olive oil and oregano.'),
  m('stirfry', 'Tofu stir-fry', 'lunch dinner', 'vegan', 'World', 'pvg', 'Tofu, broccoli, peppers, rice', 'High heat, quick hands, and more vegetables than rice.', true),
  m('minestrone', 'Minestrone', 'dinner', 'vegan', 'World', 'vpg', 'Vegetables, beans, small pasta', 'Clear out the vegetable drawer into one big pot.'),
  m('omelette', 'Vegetable omelette', 'lunch dinner', 'egg', 'World', 'pvg', 'Eggs, mushrooms, tomato, wholegrain bread', 'Fry the vegetables first, then pour the eggs over them.'),
  m('chickenbowl', 'Chicken rice bowl', 'lunch dinner', 'all', 'World', 'pgv', 'Grilled chicken, brown rice, avocado, corn, salad', 'Cook extra chicken once and use it for two lunches.'),
  m('salmon', 'Baked fish and greens', 'dinner', 'all', 'World', 'pvg', 'Any fish, green beans, small potatoes', 'One tray, 200 °C, about 15 minutes.'),
  m('tunasalad', 'Tuna and bean salad', 'lunch', 'all', 'World', 'pvf', 'Tuna, white beans, tomato, leaves, olive oil', 'Open two tins, chop some tomato, done.'),
  m('turkeywrap', 'Chicken salad wrap', 'lunch', 'all', 'World', 'pgv', 'Wholegrain wrap, chicken, lots of leaves, yogurt sauce', 'Fill it so full of leaves that it is hard to close.'),
  m('fishtacos', 'Fish tacos', 'dinner', 'all', 'World', 'pgv', 'Fish, corn tortillas, cabbage, lime', 'Pan-cook the fish with chilli and lime.'),
  // snacks
  m('chana', 'Roasted chana', 'snack', 'vegan', 'India', 'p', 'A cupped hand of roasted chickpeas', 'Keep a jar on your desk.', true),
  m('sprouts', 'Sprout chaat', 'snack', 'vegan', 'India', 'pv', 'Moong sprouts, tomato, cucumber, lemon', 'Toss everything with lemon and roasted cumin.', true),
  m('buttermilk', 'Salted chaas', 'snack', 'veg', 'India', 'd', 'Thin buttermilk, cumin, mint', 'Whisk curd with three parts water and a small pinch of salt.', true),
  m('makhana', 'Roasted makhana', 'snack', 'vegan', 'India', 'g', 'Roasted fox nuts with pepper', 'Dry-roast on low heat until they crunch.', true),
  m('fruitnuts', 'Fruit and nuts', 'snack', 'vegan', 'World', 'vf', 'One fruit, a small handful of nuts', 'Any fruit, any unsalted nuts.', true),
  m('hummusveg', 'Hummus and crunchy sticks', 'snack', 'vegan', 'World', 'pv', 'Hummus, cucumber, peppers', 'Cut the sticks in the morning, eat them at four.'),
  m('peanut', 'Apple and peanut butter', 'snack', 'vegan', 'World', 'vf', 'Apple slices, one thumb of peanut butter', 'Choose a peanut butter made of only peanuts.', true),
  m('yogurtberries', 'Yogurt and berries', 'snack', 'veg', 'World', 'dv', 'Plain yogurt, any berries', 'Frozen berries are just as good.', true),
  m('egg1', 'Boiled egg and tomato', 'snack', 'egg', 'World', 'pv', 'One boiled egg, tomato, pepper', 'Nine minutes in boiling water.', true),
];
export const mealOf = (id: string) => MEALS.find((x) => x.id === id) ?? MEALS[0];

export type Taste = { diet: Diet; jain: boolean; from: 'India' | 'World' | 'both' };
const WIDE: Record<Diet, number> = { vegan: 0, veg: 1, egg: 2, all: 3 };
export function mealsFor(slot: Slot, t: Taste): Meal[] {
  return MEALS.filter((x) => x.slot.includes(slot) && WIDE[x.diet] <= WIDE[t.diet] && (!t.jain || (x.jain && WIDE[x.diet] <= 1)) && (t.from === 'both' || x.from === t.from));
}
/** The day's meals. The same day always gives the same meals; `swaps` counts how often each one was changed. */
export function dayMeals(day: string, t: Taste, swaps: Partial<Record<Slot, number>> = {}): Record<Slot, Meal> {
  const num = [...day].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0, out = {} as Record<Slot, Meal>, used = new Set<string>();
  SLOTS.forEach(({ id }, i) => {
    const list = mealsFor(id, t), start = Math.floor(dice(num + i * 101)() * list.length) + (swaps[id] ?? 0);
    let pick = list[start % list.length];
    for (let k = 1; used.has(pick.id) && k < list.length; k++) pick = list[(start + k) % list.length];
    used.add(pick.id);
    out[id] = pick;
  });
  return out;
}
export const GLASSES = 8;
/** Portion sizes with your own hand. */
export const HAND: { part: Part; name: string; size: string; color: string }[] = [
  { part: 'plants', name: 'Vegetables and fruit', size: 'Two open hands: half of the plate', color: '#4CC97B' },
  { part: 'grain', name: 'Whole grains', size: 'One cupped hand: a quarter', color: '#F2B84B' },
  { part: 'protein', name: 'Protein', size: 'One palm: a quarter', color: '#F0705A' },
  { part: 'dairy', name: 'Milk or curd', size: 'One small bowl on the side', color: '#8FB8FF' },
  { part: 'fat', name: 'Nuts, seeds and oil', size: 'One thumb', color: '#C99AF2' },
];
export const TIPS = [
  'Eat at least five handfuls of vegetables and fruit a day.',
  'Keep salt below one teaspoon a day, counting everything.',
  'Choose water instead of sugary drinks.',
  'Take whole grains more often than white ones.',
  'Beans and lentils are cheap and full of protein.',
  'Eat slowly. Your belly needs about 20 minutes to feel full.',
  'Try to eat three colours of plants at lunch.',
  'Cook once, eat twice: tomorrow’s lunch is tonight’s dinner.',
];

// Garage and trophies: every car can be earned, in a sensible order, and the progress maths is right.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as g from '../src/garage.ts';

const zero = { parks: 0, perfect: 0, reverse: 0, parallel: 0, lorry: 0, hard: 0, clean: 0, run: 0 };

test('cars: unique ids, the first is free, star cars get dearer, every car can be earned', () => {
  assert.equal(new Set(g.SKINS.map((s) => s.id)).size, g.SKINS.length);
  assert.ok(g.skinOpen(g.SKINS[0], 0, zero, 0));
  const needs = g.SKINS.filter((s) => 'stars' in s.need).map((s) => s.need.stars);
  assert.deepEqual(needs, [...needs].sort((a, b) => a - b));
  assert.ok(Math.max(...needs) <= 600 * 3, 'star cars fit within the 1800 stars on offer');
  for (const s of g.SKINS) if ('trophy' in s.need) assert.ok(g.TROPHIES.some((t) => t.id === s.need.trophy) && s.need.tier >= 0 && s.need.tier <= 2, s.id);
});

test('trophies: tiers rise, medals and the next goal follow the value', () => {
  for (const t of g.TROPHIES) assert.ok(t.tiers[0] < t.tiers[1] && t.tiers[1] < t.tiers[2], t.id);
  assert.deepEqual(g.trophyState('parks', 0), { value: 0, medals: 0, next: 10, prev: 0 });
  assert.deepEqual(g.trophyState('parks', 10), { value: 10, medals: 1, next: 50, prev: 10 });
  assert.deepEqual(g.trophyState('parks', 500), { value: 500, medals: 3, next: null, prev: 200 });
  assert.equal(g.trophyValue({ ...zero, hard: 4 }, 9, 'hard'), 4);
  assert.equal(g.trophyValue(zero, 9, 'streak'), 9);
});

test('a trophy car opens when its medal is reached', () => {
  const chrome = g.skinById('chrome'); // Silver "Nerves of Steel": 15 Hard levels
  assert.ok(!g.skinOpen(chrome, 999, { ...zero, hard: 14 }, 0));
  assert.ok(g.skinOpen(chrome, 0, { ...zero, hard: 15 }, 0));
  assert.match(g.needText(chrome), /Silver Nerves of Steel/);
  assert.equal(g.needText(g.skinById('lime')), '★ 30');
});

test('next star car and its progress', () => {
  const a = g.nextStarCar(0);
  assert.equal(a.skin.id, 'sky');
  assert.equal(a.progress, 0);
  const b = g.nextStarCar(20); // between Sky (10) and Lime (30)
  assert.equal(b.skin.id, 'lime');
  assert.equal(b.progress, 0.5);
  assert.equal(g.nextStarCar(1800), null);
  assert.equal(g.skinById('nope').id, 'red');
});

test('art: every car the game can show has its picture', async () => {
  const { readFileSync, existsSync } = await import('node:fs');
  const { carKey, LOCKED, TAXI } = await import('../src/carKey.ts');
  const { PAINTS } = await import('../src/theme.ts');
  const list = readFileSync(new URL('../src/carArt.ts', import.meta.url), 'utf8');
  const has = (key) => assert.ok(list.includes(`'${key}':`) && existsSync(new URL(`../assets/cars/${key}.webp`, import.meta.url)), `no picture for ${key}: run npm run art`);
  for (const s of g.SKINS) {
    has(carKey(s.body, s.color, s.stripe));
    has(carKey(s.body, LOCKED));
    has(carKey('van', s.color, s.stripe));
    has(carKey('truck', s.color));
  }
  for (const b of ['hatch', 'sedan', 'suv', 'pickup']) for (const p of PAINTS) has(carKey(b, p));
  has(carKey('taxi', TAXI));
  for (const k of ['hatch', 'sedan', 'suv', 'pickup', 'van', 'truck']) has(`shadow-${k}`);
});

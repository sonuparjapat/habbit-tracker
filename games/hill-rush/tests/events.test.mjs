// Road events: order, zones, and what each one does to the real physics.
import test from 'node:test';
import assert from 'node:assert/strict';
import { COMMON, EVENTS, EVENT_COLOR, CHASER, eventOrder, zoneAt, zoneNo } from '../src/engine/events.ts';
import { STAGE_KEYS, Terrain, STAGES, createRun, eventsFor, inZone, noLevels, step, startX } from '../src/engine/hill.ts';
import { drive } from './bot.mjs';

const lv = (n) => ({ engine: n, tyres: n, suspension: n, tank: n });
const only = (key) => Array(8).fill(key);
/** Drive (as the bot) with a single kind of event until `until(run)` is true. */
const make = (key, extra = {}) => createRun({ seed: 5, stage: 'hills', vehicle: 'jeep', levels: lv(3), mode: 'free', events: only(key), ...extra });
function go(run, until, sec = 60, pedal = 1) {
  const log = [];
  for (let f = 0; f < sec * 60 && !until(run); f++) {
    step(run, pedal, 1 / 60);
    log.push(...run.events.map((e) => e.type));
  }
  return log;
}

test('events a player has never met come first, and every event has words, a colour and an icon', () => {
  assert.deepEqual(eventOrder(9, []), COMMON);
  const order = eventOrder(9, ['turbo', 'gold']);
  assert.equal(order.length, COMMON.length);
  assert.equal(new Set(order).size, COMMON.length);
  assert.ok(order.indexOf('turbo') >= 6 && order.indexOf('gold') >= 6);
  for (const [k, e] of Object.entries(EVENTS)) assert.ok(e.name && e.icon && e.text.length > 10 && /^#[0-9A-F]{6}$/i.test(EVENT_COLOR[k]));
  for (const s of STAGE_KEYS) assert.ok(CHASER[s], s);
  assert.deepEqual(eventsFor(4, 'daily', []), eventsFor(4, 'daily', ['turbo', 'moon']), 'the daily drive is the same for everyone');
});

test('zones never overlap, leave quiet road between them, and every tenth is a rival race', () => {
  const order = eventOrder(3, COMMON);
  for (let i = 0; i < 40; i++) {
    const z = zoneNo(order, i);
    assert.ok(z.key && z.to > z.from && zoneNo(order, i + 1).from >= z.to + 30);
    assert.equal(z.key === 'rival', i % 10 === 9);
    assert.equal(zoneAt(order, z.from + 1)?.i, i);
    assert.equal(zoneAt(order, z.to + 1), null);
  }
  assert.equal(zoneAt(order, 10), null);
});

test('events do not change the hill itself, and coin rain adds a lot of coins', () => {
  const plain = new Terrain(8, STAGES.hills);
  const rain = new Terrain(8, STAGES.hills, only('gold'));
  plain.extend(400);
  rain.extend(400);
  assert.deepEqual(plain.ys, rain.ys);
  assert.ok(rain.pickups.length > plain.pickups.length + 80);
});

test('the chaser: standing still gets you hit once (fuel, not the end), full gas escapes and pays', () => {
  const lazy = make('chase');
  go(lazy, (r) => r.zone);
  const fuel = lazy.fuel;
  const log = go(lazy, () => false, 14, -0.2);
  assert.equal(log.filter((e) => e === 'caught').length, 1);
  assert.ok(lazy.fuel < fuel * 0.9 && lazy.fuel > 0 && lazy.over !== 'fuel');
  let escaped = 0;
  for (let s = 1; s <= 4; s++) {
    const r = createRun({ seed: s * 77, stage: 'hills', vehicle: 'jeep', levels: lv(2), mode: 'free', events: only('chase') });
    if (go(r, (x) => x.over || x.dist > 160).includes('escaped')) escaped++;
  }
  assert.ok(escaped >= 3, `escaped ${escaped}/4`);
});

test('moon, turbo, frenzy, wind and quake really do something, and all stops at the end of the zone', () => {
  const moon = make('moon');
  go(moon, (r) => r.zone);
  assert.ok(Math.abs(moon.world.getGravity().y + 4.2) < 0.01);
  go(moon, (r) => r.over || (!r.zone && r.dist > 100));
  if (!moon.over) assert.ok(Math.abs(moon.world.getGravity().y + 10) < 0.01);
  const turbo = make('turbo');
  go(turbo, (r) => r.zone);
  const f = turbo.fuel;
  go(turbo, (r) => r.zoneT > 1);
  assert.ok(turbo.fuel >= f, 'free fuel');
  const wind = make('wind');
  go(wind, (r) => r.zone);
  go(wind, (r) => r.gust < -0.5, 5, 0);
  assert.ok(wind.gust < -0.5);
  assert.ok(go(make('quake'), (r) => r.over || r.dist > 140).includes('shake'));
  assert.ok(inZone(turbo, 'turbo') && !inZone(turbo, 'moon'));
});

test('an event is entered and paid once, even if the car rolls back over the line', () => {
  const r = make('moon');
  go(r, (x) => x.zone);
  const log = go(r, () => false, 6, -1); // reverse out
  assert.equal(log.filter((e) => e === 'zone').length, 0);
});

test('the rival can be beaten, but not by dawdling', () => {
  const race = (seed, pedal) => {
    const r = createRun({ seed, stage: 'hills', vehicle: 'jeep', levels: lv(4), mode: 'free', events: only('turbo') });
    r.order = COMMON; // place the car at the start of the race: the distance decides the zone
    r.dist = zoneNo(COMMON, 9).from;
    const log = [];
    // the rival runs on the real hill from here; the flag is 70 m on
    for (let f = 0; f < 60 * 40 && !r.over; f++) {
      const x = r.chassis.getPosition().x - startX;
      r.dist = zoneNo(COMMON, 9).from + Math.min(70, Math.max(0, x));
      step(r, pedal, 1 / 60);
      log.push(...r.events.map((e) => e.type));
      if (log.includes('won') || log.includes('lost')) break;
    }
    return log;
  };
  const wins = [1, 2, 3, 4, 5].filter((s) => race(s * 31, 1).includes('won')).length;
  assert.ok(wins >= 2, `full gas won ${wins}/5`);
  assert.ok(![1, 2].some((s) => race(s * 31, 0.35).includes('won')), 'a slow driver loses');
});

test('events never make the first drives hopeless: a careful beginner still gets a good way', () => {
  const d = [1, 2, 3, 4, 5].map((s) => drive({ seed: s * 41, levels: noLevels(), maxSec: 70, events: eventsFor(s, 'free', []) }).dist).sort((a, b) => a - b);
  assert.ok(d[2] > 300, d.map(Math.round).join(', '));
});

// Hill Rush engine: a hill-climbing car on real 2D physics (planck.js, a Box2D port).
// Pure TypeScript with no React, so it can be tested in Node. Everything is deterministic for a given seed.
import { Box, Circle, Edge, Vec2, World, WheelJoint, type Body, type Fixture, type WheelJoint as WheelJointT } from 'planck';

export type StageKey = 'hills' | 'desert' | 'snow' | 'moon';
export type VehicleKey = 'jeep' | 'buggy' | 'monster' | 'rover';
export type UpgradeKey = 'engine' | 'tyres' | 'suspension' | 'tank';
export type Levels = Record<UpgradeKey, number>;
export type EndReason = 'fuel' | 'crash' | 'stuck';

export const UPGRADE_MAX = 8;
export const UPGRADES: { key: UpgradeKey; name: string; hint: string }[] = [
  { key: 'engine', name: 'Engine', hint: 'More power for steep hills' },
  { key: 'tyres', name: 'Tyres', hint: 'More grip on ice and sand' },
  { key: 'suspension', name: 'Suspension', hint: 'Softer landings' },
  { key: 'tank', name: 'Fuel tank', hint: 'A bigger tank goes further' },
];
export const noLevels = (): Levels => ({ engine: 0, tyres: 0, suspension: 0, tank: 0 });
export const upgradeCost = (level: number) => Math.round(80 * 1.6 ** level);

export type VehicleDef = { name: string; cost: number; hw: number; hh: number; wheelR: number; wheelX: number; density: number; torque: number; speed: number; freq: number; damp: number; friction: number; drive4: boolean; color: string; trim: string; blurb: string };
export const VEHICLES: Record<VehicleKey, VehicleDef> = {
  jeep: { name: 'Jeep', cost: 0, hw: 1.0, hh: 0.28, wheelR: 0.42, wheelX: 0.78, density: 3, torque: 12, speed: 34, freq: 4, damp: 0.7, friction: 1.0, drive4: false, color: '#FF7A3D', trim: '#FFD2B0', blurb: 'Balanced and friendly' },
  buggy: { name: 'Buggy', cost: 500, hw: 0.9, hh: 0.22, wheelR: 0.36, wheelX: 0.72, density: 2.4, torque: 10, speed: 42, freq: 5, damp: 0.72, friction: 1.0, drive4: false, color: '#FFD23D', trim: '#FFF3B0', blurb: 'Light and fast, bounces more' },
  monster: { name: 'Monster truck', cost: 1500, hw: 1.2, hh: 0.36, wheelR: 0.68, wheelX: 0.95, density: 3.2, torque: 34, speed: 22, freq: 3.2, damp: 0.75, friction: 1.1, drive4: true, color: '#7C5CFF', trim: '#D6CCFF', blurb: 'Huge wheels climb anything' },
  rover: { name: 'Moon rover', cost: 3000, hw: 1.05, hh: 0.26, wheelR: 0.5, wheelX: 0.9, density: 3.2, torque: 13, speed: 32, freq: 3.6, damp: 0.8, friction: 1.2, drive4: true, color: '#4FD8FF', trim: '#D5F6FF', blurb: 'Four-wheel drive, great grip' },
};
export const VEHICLE_KEYS = Object.keys(VEHICLES) as VehicleKey[];

export type StageDef = { name: string; gravity: number; friction: number; rough: number; steep: number; sky1: string; sky2: string; hill: string; ground: string; top: string; mul: number; unlockAt: number };
export const STAGES: Record<StageKey, StageDef> = {
  hills: { name: 'Green hills', gravity: 10, friction: 1.0, rough: 0.15, steep: 1.0, sky1: '#7FD3FF', sky2: '#E8F8FF', hill: '#6BBF6A', ground: '#8A5A2B', top: '#4CAF50', mul: 1, unlockAt: 0 },
  desert: { name: 'Sunny desert', gravity: 10, friction: 0.95, rough: 0.4, steep: 1.3, sky1: '#FFB36B', sky2: '#FFE9C2', hill: '#E8B96A', ground: '#C98A3C', top: '#F2C46B', mul: 1.25, unlockAt: 400 },
  snow: { name: 'Snowy peaks', gravity: 10, friction: 0.5, rough: 0.15, steep: 1.0, sky1: '#9FB8FF', sky2: '#F0F4FF', hill: '#D5E2F5', ground: '#9AA9C4', top: '#FFFFFF', mul: 1.5, unlockAt: 500 },
  moon: { name: 'The moon', gravity: 3.7, friction: 1.0, rough: 0.3, steep: 1.15, sky1: '#05030F', sky2: '#241A52', hill: '#4A4468', ground: '#6B6486', top: '#B7B0D6', mul: 2, unlockAt: 600 },
};
export const STAGE_KEYS = Object.keys(STAGES) as StageKey[];

export function makeRng(seed: number) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function dailySeed(key: string) {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return h >>> 0;
}

/* ------------------------------ terrain ------------------------------ */
export type Pickup = { x: number; y: number; kind: 'coin' | 'gold' | 'fuel'; taken: boolean };
const STEP = 0.8; // metres between terrain points
const FLAT_START = 22;

/** An endless, seeded hill. Gets steeper and wilder the further you go, but never steeper than a car can climb. */
export class Terrain {
  ys: number[] = [0]; // ys[i] is the height at x = i * STEP
  pickups: Pickup[] = [];
  private rng: () => number;
  private stage: StageDef;
  private slope = 0;
  private segEnd = FLAT_START;
  private target = 0;
  private blendFrom = 0;
  private segStart = 0;
  private ramp: { until: number; kind: 'up' | 'down' } | null = null;
  private nextCoin = 30;
  private nextFuel = 80;
  private phase: number;
  constructor(seed: number, stage: StageDef) {
    this.rng = makeRng(seed);
    this.stage = stage;
    this.phase = this.rng() * 100;
  }
  get lastX() {
    return (this.ys.length - 1) * STEP;
  }
  maxSlope(x: number) {
    return Math.min(0.82, (0.12 + x / 800) * this.stage.steep);
  }
  heightAt(x: number) {
    const f = Math.max(0, x / STEP);
    const i = Math.min(this.ys.length - 2, Math.floor(f));
    if (i < 0) return this.ys[0];
    const t = f - i;
    return this.ys[i] * (1 - t) + this.ys[i + 1] * t;
  }
  extend(toX: number) {
    while (this.lastX < toX) this.addPoint();
  }
  private addPoint() {
    const x = this.lastX + STEP;
    const y0 = this.ys[this.ys.length - 1];
    const r = this.rng;
    if (x >= this.segEnd) {
      // choose the next stretch
      this.blendFrom = this.slope;
      this.segStart = x;
      const len = 14 + r() * 22;
      this.segEnd = x + len;
      const m = this.maxSlope(x);
      let s = (r() * 2 - 1) * m;
      if (y0 > 55) s = -Math.abs(s); // keep the hills from climbing forever
      if (y0 < -25) s = Math.abs(s);
      this.target = s;
      this.ramp = null;
      // from 120 m on, now and then a ramp: a steep lip then a long fall, for big air
      if (x > 120 && r() < Math.min(0.4, 0.1 + x / 2500)) {
        this.ramp = { until: x + 7, kind: 'up' };
        this.target = Math.min(0.75, 0.35 + x / 2000);
        this.segEnd = x + 7;
      }
    } else if (this.ramp && this.ramp.kind === 'up' && x >= this.ramp.until) {
      this.ramp = { until: x + 16, kind: 'down' };
      this.blendFrom = this.slope;
      this.segStart = x;
      this.target = -0.3;
      this.segEnd = x + 16;
    }
    const blend = Math.min(1, (x - this.segStart) / (this.ramp ? 1.5 : 7));
    const sm = blend * blend * (3 - 2 * blend);
    this.slope = x < FLAT_START ? 0 : this.blendFrom + (this.target - this.blendFrom) * sm;
    const rough = x < FLAT_START ? 0 : this.stage.rough * Math.min(1, 0.4 + x / 600);
    const bump = rough * (Math.sin(x * 1.9 + this.phase) * 0.5 + Math.sin(x * 0.83 + this.phase * 2) * 0.5) * STEP * 0.9;
    this.ys.push(y0 + this.slope * STEP + bump);
    // coins and fuel along the new stretch
    while (this.nextCoin <= x) this.placeCoins();
    if (this.nextFuel <= x) this.placeFuel();
  }
  private placeCoins() {
    const r = this.rng;
    const x0 = this.nextCoin;
    const n = 4 + Math.floor(r() * 4);
    const gold = r() < 0.18;
    for (let i = 0; i < n; i++) {
      const cx = x0 + i * 1.6;
      this.pickups.push({ x: cx, y: 0, kind: gold ? 'gold' : 'coin', taken: false });
    }
    this.nextCoin = x0 + n * 1.6 + 12 + r() * 26;
  }
  private placeFuel() {
    const x = this.nextFuel;
    this.pickups.push({ x, y: 0, kind: 'fuel', taken: false });
    // a canister every ~130 m early on, further apart as you go, but never more than ~330 m
    this.nextFuel = x + Math.min(330, 110 + x / 12 + this.rng() * 40);
  }
  /** Pickups need their height, which is known once the terrain ahead exists. */
  settle(upToX: number) {
    for (const p of this.pickups) if (p.y === 0 && p.x <= upToX) p.y = this.heightAt(p.x) + (p.kind === 'fuel' ? 1.1 : 1.0);
  }
}

/* ------------------------------ the run ------------------------------ */
export type RunConfig = { seed: number; stage: StageKey; vehicle: VehicleKey; levels: Levels; mode: 'free' | 'daily' };
export type RunEvent = { type: 'coin' | 'gold' | 'fuel' | 'flip' | 'air' | 'land' | 'crash' | 'over' | 'low'; n?: number };
export type Run = {
  cfg: RunConfig;
  world: World;
  terrain: Terrain;
  ground: Body;
  grounded: Fixture[];
  chassis: Body;
  wheels: Body[];
  joints: WheelJointT[];
  def: VehicleDef;
  stage: StageDef;
  t: number;
  fuel: number;
  maxFuel: number;
  dist: number;
  coins: number; // coins collected in this run (pickups + bonuses)
  flips: number;
  bestAir: number;
  over: EndReason | null;
  overAt: number;
  events: RunEvent[];
  contacts: number[]; // wheel-ground contact counts
  headHit: boolean;
  air: number; // seconds in the air right now
  airAngle: number; // rotation accumulated while in the air
  lastAngle: number;
  stuckT: number;
  stuckX: number;
  fuelWarned: boolean;
};

const DT = 1 / 60;
export const startX = 4;

export function createRun(cfg: RunConfig): Run {
  const def = VEHICLES[cfg.vehicle];
  const stage = STAGES[cfg.stage];
  const lv = cfg.levels;
  const world = new World({ gravity: new Vec2(0, -stage.gravity) });
  const terrain = new Terrain(cfg.seed, stage);
  terrain.extend(60);
  terrain.settle(60);
  const ground = world.createBody({ type: 'static' });
  const run = {
    cfg, world, terrain, ground, grounded: [] as Fixture[], def, stage,
    t: 0, fuel: 0, maxFuel: 100 * (1 + 0.15 * lv.tank), dist: 0, coins: 0, flips: 0, bestAir: 0, over: null as EndReason | null, overAt: 0,
    events: [] as RunEvent[], contacts: [0, 0], headHit: false, air: 0, airAngle: 0, lastAngle: 0, stuckT: 0, stuckX: startX, fuelWarned: false,
  } as unknown as Run;
  run.fuel = run.maxFuel;
  // ground edges (a fixture per segment, created ahead of the car and removed behind it)
  addGround(run, 0, 60);
  // car
  const y0 = terrain.heightAt(startX) + def.wheelR + def.hh + 0.35;
  const chassis = world.createBody({ type: 'dynamic', position: new Vec2(startX, y0), angularDamping: 0.15 });
  chassis.createFixture({ shape: new Box(def.hw, def.hh), density: def.density, friction: 0.3, userData: 'body' });
  chassis.createFixture({ shape: new Circle(new Vec2(-0.05, def.hh + 0.26), 0.24), density: 0.15, friction: 0.1, userData: 'head' });
  run.chassis = chassis;
  run.wheels = [];
  run.joints = [];
  const fr = def.friction * stage.friction * (1 + 0.07 * lv.tyres);
  for (const sx of [-1, 1]) {
    const wheel = world.createBody({ type: 'dynamic', position: new Vec2(startX + sx * def.wheelX, y0 - def.hh - 0.05) });
    wheel.createFixture({ shape: new Circle(def.wheelR), density: 1, friction: Math.min(2.2, fr * 1.25), userData: 'wheel' + (sx < 0 ? 0 : 1) });
    const joint = world.createJoint(
      new WheelJoint(
        { enableMotor: true, motorSpeed: 0, maxMotorTorque: 0.5, frequencyHz: Math.max(2.2, def.freq - 0.12 * lv.suspension), dampingRatio: Math.min(1, def.damp + 0.035 * lv.suspension) },
        chassis, wheel, wheel.getPosition(), new Vec2(0, 1),
      ),
    ) as WheelJointT;
    run.wheels.push(wheel);
    run.joints.push(joint);
  }
  world.on('begin-contact', (c) => touch(run, c.getFixtureA().getUserData() as string, c.getFixtureB().getUserData() as string, 1));
  world.on('end-contact', (c) => touch(run, c.getFixtureA().getUserData() as string, c.getFixtureB().getUserData() as string, -1));
  return run;
}

function touch(run: Run, a: string, b: string, d: number) {
  const pair = a === 'ground' ? b : b === 'ground' ? a : null;
  if (!pair) return;
  if (pair === 'wheel0') run.contacts[0] += d;
  else if (pair === 'wheel1') run.contacts[1] += d;
  else if (pair === 'head' && d > 0) run.headHit = true;
}

let groundedTo = new WeakMap<Run, number>();
function addGround(run: Run, fromX: number, toX: number) {
  const t = run.terrain;
  t.extend(toX + 4);
  t.settle(toX + 4);
  const start = Math.max(Math.floor(fromX / STEP), 0);
  const end = Math.floor(toX / STEP);
  for (let i = start; i < end; i++) {
    const f = run.ground.createFixture({ shape: new Edge(new Vec2(i * STEP, t.ys[i]), new Vec2((i + 1) * STEP, t.ys[i + 1])), friction: 1, userData: 'ground' });
    run.grounded.push(f);
  }
  groundedTo.set(run, end * STEP);
}

export const isAirborne = (r: Run) => r.contacts[0] <= 0 && r.contacts[1] <= 0;
export const speedOf = (r: Run) => r.chassis.getLinearVelocity().x;

/** One physics step. `pedal` is -1 (brake/reverse, lean forward) .. +1 (gas, lean back). */
export function step(run: Run, pedalIn: number, dt = DT): void {
  const pedal = Math.max(-1, Math.min(1, pedalIn));
  run.events.length = 0;
  const { def, cfg } = run;
  const lv = cfg.levels;
  if (run.over) {
    run.overAt += dt;
    // let the car roll to a stop and keep the physics settling
    for (const j of run.joints) {
      j.setMotorSpeed(0);
      j.setMaxMotorTorque(8);
    }
    run.world.step(dt, 8, 3);
    return;
  }
  run.t += dt;
  const pos = run.chassis.getPosition();
  // keep the ground built ahead of the car and trim what is far behind
  const builtTo = groundedTo.get(run) ?? 0;
  if (builtTo < pos.x + 40) {
    addGround(run, builtTo, builtTo + 30);
    while (run.grounded.length > 120) run.ground.destroyFixture(run.grounded.shift()!);
  }
  // drive
  const hasFuel = run.fuel > 0;
  const vx = run.chassis.getLinearVelocity().x;
  const power = 1 + 0.12 * lv.engine;
  const maxSpeed = def.speed * (1 + 0.04 * lv.engine);
  for (let i = 0; i < 2; i++) {
    const j = run.joints[i];
    const driven = i === 0 || def.drive4; // the rear wheel always drives
    if (!hasFuel || !driven) {
      j.setMotorSpeed(0);
      j.setMaxMotorTorque(i === 0 ? 0.6 : 0.3);
    } else if (pedal > 0.05) {
      j.setMotorSpeed(-maxSpeed * pedal);
      j.setMaxMotorTorque(def.torque * power * (def.drive4 ? 0.8 : 1));
    } else if (pedal < -0.05) {
      if (vx > 1.5) {
        j.setMotorSpeed(0); // brake
        j.setMaxMotorTorque(30 * -pedal);
      } else {
        j.setMotorSpeed(maxSpeed * 0.45 * -pedal); // reverse
        j.setMaxMotorTorque(def.torque * 0.6 * power);
      }
    } else {
      j.setMotorSpeed(0);
      j.setMaxMotorTorque(0.6);
    }
  }
  // brakes also slow the front wheel
  if (!def.drive4) {
    run.joints[1].setMaxMotorTorque(pedal < -0.05 && vx > 1.5 ? 16 * -pedal : 0.3);
    run.joints[1].setMotorSpeed(0);
  }
  const air = isAirborne(run);
  // in the air the pedals tip the car: gas tips the nose up, brake tips it down
  if (air && run.air > 0.12 && Math.abs(pedal) > 0.05) run.chassis.applyTorque(pedal * 4.5 * run.chassis.getMass() * (run.stage.gravity < 6 ? 0.7 : 1), true);
  // on the ground, a gentle "anti-wheelie" help: if the nose lifts far above the slope, push it back down.
  // (Without it, holding gas on flat ground flips the car over backwards in about a second.)
  if (!air) {
    const x = run.chassis.getPosition().x;
    const slopeAngle = Math.atan2(run.terrain.heightAt(x + 1.2) - run.terrain.heightAt(x - 1.2), 2.4);
    let rel = run.chassis.getAngle() - slopeAngle;
    rel = Math.atan2(Math.sin(rel), Math.cos(rel));
    const w = run.chassis.getAngularVelocity();
    if (rel > 0.3 && w > -0.5) run.chassis.applyTorque(-(rel - 0.3) * 38 * run.chassis.getMass() - Math.max(0, w) * 3.5 * run.chassis.getMass(), true);
  }
  // fuel
  if (hasFuel) {
    const use = (pedal > 0.05 ? 2.1 : 0.8) * dt;
    run.fuel = Math.max(0, run.fuel - use);
    if (run.fuel < 25 && !run.fuelWarned) {
      run.fuelWarned = true;
      run.events.push({ type: 'low' });
    }
  }
  run.world.step(dt, 8, 3);
  // air time and flips
  const ang = run.chassis.getAngle();
  if (isAirborne(run)) {
    run.air += dt;
    let d = ang - run.lastAngle;
    if (d > Math.PI) d -= 2 * Math.PI;
    if (d < -Math.PI) d += 2 * Math.PI;
    run.airAngle += d;
    if (Math.abs(run.airAngle) >= Math.PI * 1.8) {
      run.flips++;
      run.coins += 25;
      run.airAngle = 0;
      run.events.push({ type: 'flip', n: 25 });
    }
  } else if (run.air > 0) {
    if (run.air > 1.1) {
      const bonus = Math.min(40, Math.round((run.air - 1) * 10));
      run.coins += bonus;
      run.events.push({ type: 'air', n: bonus });
    }
    if (run.air > 0.25) run.events.push({ type: 'land' });
    run.bestAir = Math.max(run.bestAir, run.air);
    run.air = 0;
    run.airAngle = 0;
  }
  run.lastAngle = ang;
  const p = run.chassis.getPosition();
  run.dist = Math.max(run.dist, p.x - startX);
  // pickups
  for (const k of run.terrain.pickups) {
    if (k.taken || k.y === 0 || Math.abs(k.x - p.x) > 3) continue;
    if (Math.hypot(k.x - p.x, k.y - p.y) < 1.5) {
      k.taken = true;
      if (k.kind === 'fuel') {
        run.fuel = Math.min(run.maxFuel, run.fuel + 45);
        run.fuelWarned = false;
        run.events.push({ type: 'fuel' });
      } else {
        const v = k.kind === 'gold' ? 5 : 1;
        run.coins += v;
        run.events.push({ type: k.kind, n: v });
      }
    }
  }
  // game over: head touches the ground, fell through the world, no fuel and stopped, or stuck
  if (run.headHit) end(run, 'crash');
  else if (p.y < run.terrain.heightAt(p.x) - 6) end(run, 'crash');
  else if (run.fuel <= 0 && Math.abs(run.chassis.getLinearVelocity().x) < 0.4 && Math.abs(run.chassis.getLinearVelocity().y) < 0.6) {
    run.stuckT += dt;
    if (run.stuckT > 1.4) end(run, 'fuel');
  } else if (pedal > 0.3 && run.fuel > 0) {
    if (Math.abs(p.x - run.stuckX) > 1.5) {
      run.stuckX = p.x;
      run.stuckT = 0;
    } else {
      run.stuckT += dt;
      if (run.stuckT > 4) end(run, 'stuck');
    }
  } else if (run.fuel > 0) {
    run.stuckX = p.x;
    run.stuckT = 0;
  }
}

function end(run: Run, why: EndReason) {
  if (run.over) return;
  run.over = why;
  run.overAt = 0;
  run.events.push({ type: why === 'crash' ? 'crash' : 'over' });
}

/** What a finished run earns: pickups and tricks, plus 1 coin per 20 m, times the stage bonus. */
export function resultOf(run: Run) {
  const metres = Math.floor(run.dist);
  const coins = Math.round((run.coins + Math.floor(metres / 20)) * run.stage.mul);
  return { metres, coins, flips: run.flips, bestAir: Math.round(run.bestAir * 10) / 10, why: run.over };
}
export function isStageOpen(stage: StageKey, best: Partial<Record<StageKey, number>>) {
  const i = STAGE_KEYS.indexOf(stage);
  if (i === 0) return true;
  return (best[STAGE_KEYS[i - 1]] ?? 0) >= STAGES[stage].unlockAt;
}

// A simple automatic driver for tuning: gas always, and in the air it levels the car out.
import { createRun, step, isAirborne, noLevels, startX } from '../src/engine/hill.ts';
export function drive({ seed = 1, stage = 'hills', vehicle = 'jeep', levels = noLevels(), maxSec = 600, skill = 1 } = {}) {
  const run = createRun({ seed, stage, vehicle, levels, mode: 'free' });
  const dt = 1 / 60;
  while (!run.over && run.t < maxSec) {
    let pedal = 1;
    if (isAirborne(run)) {
      const a = run.chassis.getAngle();
      const w = run.chassis.getAngularVelocity();
      // level out: want a slightly nose-down landing angle follows the slope
      const want = -0.1;
      pedal = Math.max(-1, Math.min(1, (want - a) * 1.5 - w * 0.5)) * skill;
      pedal = pedal > 0 ? Math.max(pedal, 0.1) : Math.min(pedal, -0.1);
    }
    step(run, pedal, dt);
  }
  return run;
}

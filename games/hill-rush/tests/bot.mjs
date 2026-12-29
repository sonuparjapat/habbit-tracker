// A simple automatic driver for tuning: gas always, and in the air it levels the car out.
import { createRun, step, isAirborne, noLevels } from '../src/engine/hill.ts';
export function drive({ seed = 1, stage = 'hills', vehicle = 'jeep', levels = noLevels(), maxSec = 600, skill = 1, events } = {}) {
  const run = createRun({ seed, stage, vehicle, levels, mode: 'free', events });
  const dt = 1 / 60;
  while (!run.over && run.t < maxSec) {
    let pedal = 1;
    const bx = run.chassis.getPosition().x;
    // like a careful player: ease off before a rock or log
    if (!isAirborne(run) && run.terrain.obstacles.some((o) => o.x > bx + 1 && o.x < bx + 5.5 && o.h > 0.5)) pedal = run.chassis.getLinearVelocity().x > 9 ? 0.3 : 1;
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

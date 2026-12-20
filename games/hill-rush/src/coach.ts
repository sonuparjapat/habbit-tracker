/**
 * The coached first drive. The coach shows one tip at a time and moves on when the player
 * has actually done it (held gas, braked, landed a jump, found fuel). Plain TypeScript so tests
 * can drive the real physics through it.
 */
export type ControlMode = 'pedals' | 'slide' | 'tilt';
export type CoachKey = 'gas' | 'brake' | 'air' | 'fuel' | 'go';

/** What the player did since the tip appeared. */
export type Seen = { t: number; gas: number; brake: number; landed: boolean; fuel: boolean };
export const fresh = (): Seen => ({ t: 0, gas: 0, brake: 0, landed: false, fuel: false });

const GAS: Record<ControlMode, string> = {
  pedals: 'Hold the glowing accelerator pedal (right) to drive.',
  slide: 'Touch the lower screen and slide your thumb right to drive.',
  tilt: 'Tilt your phone to the right to drive.',
};
const BRAKE: Record<ControlMode, string> = {
  pedals: 'Good! Now press the glowing brake pedal (left) to slow down.',
  slide: 'Good! Now slide left to brake.',
  tilt: 'Good! Now tilt to the left to brake.',
};

export const COACH: { key: CoachKey; text: (m: ControlMode) => string }[] = [
  { key: 'gas', text: (m) => GAS[m] },
  { key: 'brake', text: (m) => BRAKE[m] },
  { key: 'air', text: () => 'Drive on! Over a bump you fly: in the air, gas tips the nose up and brake tips it down. Land on your wheels!' },
  { key: 'fuel', text: () => 'Watch the ⛽ bar. Drive into fuel cans to fill it up. When it is empty, the drive ends.' },
  { key: 'go', text: () => 'That’s it! Coins buy upgrades in the Garage. Go as far as you can!' },
];

/** Is the current tip done? */
export function coachDone(key: CoachKey, s: Seen) {
  switch (key) {
    case 'gas':
      return s.gas >= 1.2; // seconds of gas
    case 'brake':
      return s.brake >= 0.3;
    case 'air':
      return s.landed || s.t > 20;
    case 'fuel':
      return s.fuel || s.t > 9;
    case 'go':
      return s.t > 5;
  }
}

/** Count what happened in one physics step. */
export function coachTrack(s: Seen, pedal: number, dt: number, events: { type: string }[]) {
  s.t += dt;
  if (pedal > 0.05) s.gas += dt;
  if (pedal < -0.05) s.brake += dt;
  for (const ev of events) {
    if (ev.type === 'land') s.landed = true;
    if (ev.type === 'fuel') s.fuel = true;
  }
}

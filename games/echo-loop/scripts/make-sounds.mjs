// Generates every Echo Loop sound and the music loop from code, so they are 100% our own (no licences needed).
// Run: node scripts/make-sounds.mjs   → writes assets/sounds/*.wav
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 22050;
const dir = new URL('../assets/sounds/', import.meta.url);
mkdirSync(dir, { recursive: true });

function save(name, samples) {
  const data = Buffer.alloc(samples.length * 2);
  samples.forEach((s, i) => data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), i * 2));
  const head = Buffer.alloc(44);
  head.write('RIFF', 0); head.writeUInt32LE(36 + data.length, 4); head.write('WAVE', 8);
  head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(1, 22);
  head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 2, 28); head.writeUInt16LE(2, 32); head.writeUInt16LE(16, 34);
  head.write('data', 36); head.writeUInt32LE(data.length, 40);
  writeFileSync(new URL(name, dir), Buffer.concat([head, data]));
  console.log(`${name}: ${(samples.length / RATE).toFixed(2)} s, ${Math.round((44 + data.length) / 1024)} KB`);
}
const empty = (s) => new Float32Array(Math.round(s * RATE));
const note = (n) => 440 * 2 ** ((n - 69) / 12);
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
function bell(buf, at, freq, dur, vol) {
  const start = Math.round(at * RATE);
  for (let i = 0; i < dur * RATE && start + i < buf.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.006) * Math.exp(-t * (3.5 / dur));
    buf[start + i] += vol * env * (Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(4 * Math.PI * freq * t) + 0.1 * Math.sin(6.02 * Math.PI * freq * t));
  }
}

/* Tap — a soft wooden click */
{
  const b = empty(0.06);
  for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.5 * Math.exp(-t * 90) * Math.sin(2 * Math.PI * 520 * t) + 0.15 * (rnd() * 2 - 1) * Math.exp(-t * 160); }
  save('tap.wav', b);
}

/* Step — a soft glassy blip each tick */
{
  const b = empty(0.09);
  for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.35 * Math.exp(-t * 45) * Math.sin(2 * Math.PI * 660 * t) + 0.12 * Math.exp(-t * 70) * Math.sin(2 * Math.PI * 1320 * t); }
  save('step.wav', b);
}

/* Rewind — a quick reversed sweep: the loop winds back */
{
  const b = empty(0.55);
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    const f = 1400 - 1000 * (t / 0.55);
    const env = Math.sin(Math.PI * Math.min(1, t / 0.55));
    b[i] = 0.3 * env * (Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(2 * Math.PI * f * 1.5 * t));
  }
  save('rewind.wav', b);
}

/* Plate — a bright click-chime: something was pressed */
{
  const b = empty(0.3);
  bell(b, 0, note(84), 0.28, 0.3);
  bell(b, 0.05, note(91), 0.22, 0.2);
  save('plate.wav', b);
}

/* Bump — you walked into a wall or a closed door */
{
  const b = empty(0.14);
  for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.55 * Math.exp(-t * 32) * Math.sin(2 * Math.PI * 110 * t) + 0.06 * (rnd() * 2 - 1) * Math.exp(-t * 60); }
  save('bump.wav', b);
}

/* Win — a rising shimmer */
{
  const b = empty(1.5);
  [76, 81, 85, 88, 93].forEach((n, i) => bell(b, i * 0.09, note(n), 1.0, 0.2));
  save('win.wav', b);
}

/* Music — a calm, mysterious 24-second loop: soft pads and a slowly repeating arpeggio (an echo of itself) */
{
  const len = 24;
  const b = empty(len);
  const chords = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]]; // Am F G Em (low)
  chords.forEach((c, i) => c.forEach((n) => bell(b, i * 6, note(n - 12), 5.5, 0.07)));
  const arp = [69, 72, 76, 72, 77, 81, 77, 72, 71, 74, 79, 74, 67, 71, 76, 71];
  for (let i = 0; i < 48; i++) {
    const n = arp[i % arp.length];
    bell(b, i * 0.5, note(n), 0.9, 0.06); // the melody...
    bell(b, i * 0.5 + 0.25, note(n), 0.6, 0.025); // ...and its quiet echo
  }
  for (let i = 0; i < 0.05 * RATE; i++) { b[i] *= i / (0.05 * RATE); b[b.length - 1 - i] *= i / (0.05 * RATE); }
  save('music.wav', b);
}

// Generates every Chor Sipahi sound and the music loop from code, so they are 100% our own (no licences needed).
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

/* Flip — a chit turning over: a quick paper swish */
{
  const b = empty(0.16);
  let lp = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    lp += 0.35 * ((rnd() * 2 - 1) - lp);
    b[i] = (0.5 * lp + 0.12 * Math.sin(2 * Math.PI * (900 - 3000 * t) * t)) * Math.sin(Math.PI * Math.min(1, t / 0.16));
  }
  save('flip.wav', b);
}

/* Drum — the big reveal: a low dhol-like thump with a short tail */
{
  const b = empty(0.4);
  for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.75 * Math.exp(-t * 14) * Math.sin(2 * Math.PI * (95 - 40 * t) * t) + 0.1 * (rnd() * 2 - 1) * Math.exp(-t * 90); }
  save('drum.wav', b);
}

/* Wrong — a comic descending two-note buzz (the Mantri accused the wrong person) */
{
  const b = empty(0.5);
  for (let i = 0; i < b.length; i++) { const t = i / RATE; const f = t < 0.22 ? 330 : 247; const env = Math.exp(-(t % 0.22) * 6); b[i] = 0.3 * env * Math.sign(Math.sin(2 * Math.PI * f * t)); }
  save('wrong.wav', b);
}

/* Win — a bright rising chime */
{
  const b = empty(1.4);
  [74, 78, 81, 86, 90].forEach((n, i) => bell(b, i * 0.1, note(n), 0.9, 0.22));
  save('win.wav', b);
}

/* Music — playful 20-second loop in D major: soft plucked bass and a light marimba-like melody */
{
  const len = 20;
  const b = empty(len);
  const bass = [50, 50, 57, 57, 55, 55, 52, 57]; // a gentle walking bass, 2.5 s each
  bass.forEach((n, i) => { bell(b, i * 2.5, note(n - 12), 2.2, 0.16); bell(b, i * 2.5 + 1.25, note(n), 1.1, 0.08); });
  const mel = [81, 78, 74, 78, 81, 83, 81, 78, 76, 74, 76, 78, 74, 71, 74, 76, 78, 81, 78, 76];
  mel.forEach((n, i) => bell(b, 0.6 + i * 0.95, note(n), 0.7, 0.07));
  for (let i = 0; i < 0.05 * RATE; i++) { b[i] *= i / (0.05 * RATE); b[b.length - 1 - i] *= i / (0.05 * RATE); }
  save('music.wav', b);
}

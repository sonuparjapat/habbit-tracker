// Generates every sound and the music loop from code, so they are 100% our own (no licences needed).
// Run: node scripts/make-sounds.mjs   → writes assets/sounds/*.wav
import { mkdirSync, writeFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';

const RATE = 22050;
const dir = new URL('../assets/sounds/', import.meta.url);
mkdirSync(dir, { recursive: true });

/** Save samples (numbers between -1 and 1) as a 16-bit mono WAV file. */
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

const empty = (seconds) => new Float32Array(Math.round(seconds * RATE));
const note = (n) => 440 * 2 ** ((n - 69) / 12); // MIDI note number → frequency

/** Add a soft bell-like tone into `buf` starting at `at` seconds. */
function bell(buf, at, freq, dur, vol) {
  const start = Math.round(at * RATE);
  for (let i = 0; i < dur * RATE && start + i < buf.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.008) * Math.exp(-t * (3.2 / dur));
    buf[start + i] += vol * env * (Math.sin(2 * Math.PI * freq * t) + 0.35 * Math.sin(4 * Math.PI * freq * t) + 0.12 * Math.sin(6 * Math.PI * freq * t));
  }
}

// Repeatable "random" so the files come out the same every time
let seed = 42;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/* Tap — a light pencil tick */
{
  const b = empty(0.06);
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    b[i] = 0.45 * Math.exp(-t * 120) * Math.sin(2 * Math.PI * 1800 * t) + 0.15 * (rnd() * 2 - 1) * Math.exp(-t * 260);
  }
  save('tap.wav', b);
}

/* Cross — a short pencil scratch (marking ✗) */
{
  const b = empty(0.12);
  let lp = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    lp += 0.55 * ((rnd() * 2 - 1) - lp);
    b[i] = 0.45 * lp * Math.sin(Math.PI * Math.min(1, t / 0.12)) * (0.7 + 0.3 * Math.sin(2 * Math.PI * 60 * t));
  }
  save('cross.wav', b);
}

/* Check — a soft high tick (marking ✓) */
{
  const b = empty(0.3);
  bell(b, 0, note(88), 0.25, 0.2);
  save('check.wav', b);
}

/* Page — a papery swish (opening a case, reading a hint) */
{
  const b = empty(0.35);
  let lp = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    lp += 0.18 * ((rnd() * 2 - 1) - lp);
    b[i] = 0.6 * lp * Math.sin(Math.PI * Math.min(1, t / 0.35));
  }
  save('page.wav', b);
}

/* Bad — a low "not quite" (wrong accusation) */
{
  const b = empty(0.5);
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    b[i] = 0.3 * Math.min(1, t / 0.01) * Math.exp(-t * 6) * Math.sin(2 * Math.PI * (180 - 50 * t) * t);
  }
  bell(b, 0.12, note(51), 0.35, 0.12);
  save('bad.wav', b);
}

/* Win — case solved: a little "ta-da" */
{
  const b = empty(1.6);
  [69, 72, 76, 81].forEach((n, i) => bell(b, i * 0.1, note(n), 0.9, 0.22));
  [76, 81, 84].forEach((n) => bell(b, 0.55, note(n), 1.0, 0.13));
  save('win.wav', b);
}

/* Music — a quiet 24-second mystery loop: soft minor jazz chords and a walking bass */
{
  const len = 24;
  const b = empty(len);
  const chords = [[57, 60, 64, 67, 71], [53, 57, 60, 64], [50, 53, 57, 60, 64], [52, 56, 59, 62]]; // Am9, Fmaj7, Dm9, E7
  chords.forEach((ch, c) => {
    const at = c * 6;
    for (const n of ch) {
      const f = note(n - 12);
      const start = Math.round(at * RATE);
      for (let i = 0; i < 6 * RATE; i++) {
        const t = i / RATE;
        const env = Math.min(1, t / 1.0) * Math.min(1, (6 - t) / 1.0);
        b[start + i] += 0.032 * env * (Math.sin(2 * Math.PI * f * t) + 0.2 * Math.sin(2 * Math.PI * f * 2.004 * t));
      }
    }
  });
  // walking bass: plucked notes, two per second
  const walk = [45, 48, 52, 55, 53, 52, 50, 48, 41, 45, 48, 52, 50, 48, 45, 43, 38, 41, 45, 48, 47, 44, 40, 44];
  walk.forEach((n, i) => {
    const start = Math.round(i * 1.0 * RATE);
    const f = note(n - 12);
    for (let k = 0; k < 0.9 * RATE && start + k < b.length; k++) {
      const t = k / RATE;
      b[start + k] += 0.09 * Math.min(1, t / 0.01) * Math.exp(-t * 4) * (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t));
    }
  });
  const melody = [76, 0, 72, 74, 0, 71, 0, 0, 69, 72, 0, 76, 0, 74, 72, 0];
  melody.forEach((n, i) => n && bell(b, 0.5 + i * 1.45, note(n), 1.2, 0.05));
  for (let i = 0; i < 0.05 * RATE; i++) { b[i] *= i / (0.05 * RATE); b[b.length - 1 - i] *= i / (0.05 * RATE); }
  save('music.wav', b);
}

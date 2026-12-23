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
let seed = 7;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);

/** A bright bell tone added into `buf` at `at` seconds. */
function bell(buf, at, freq, dur, vol) {
  const st = Math.round(at * RATE);
  for (let i = 0; i < dur * RATE && st + i < buf.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.005) * Math.exp(-t * (3.5 / dur));
    buf[st + i] += vol * env * (Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(4 * Math.PI * freq * t) + 0.1 * Math.sin(6 * Math.PI * freq * t));
  }
}
/** A tone that slides from f0 to f1 (square-ish, like an arcade blip). */
function sweep(buf, at, f0, f1, dur, vol, shape = 0.35) {
  const st = Math.round(at * RATE);
  let ph = 0;
  for (let i = 0; i < dur * RATE && st + i < buf.length; i++) {
    const t = i / RATE;
    const f = f0 + (f1 - f0) * (t / dur);
    ph += (2 * Math.PI * f) / RATE;
    const env = Math.min(1, t / 0.004) * (1 - t / dur);
    buf[st + i] += vol * env * (Math.sin(ph) + shape * Math.sin(3 * ph) / 3);
  }
}
/** A puff of filtered noise (whooshes, swishes, thuds). */
function noise(buf, at, dur, vol, smooth, envPow = 1) {
  const st = Math.round(at * RATE);
  let lp = 0;
  for (let i = 0; i < dur * RATE && st + i < buf.length; i++) {
    const t = i / RATE;
    lp += smooth * ((rnd() * 2 - 1) - lp);
    buf[st + i] += vol * lp * Math.sin(Math.PI * Math.min(1, t / dur)) ** envPow;
  }
}

{ const b = empty(0.06); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.38 * Math.exp(-t * 110) * Math.sin(2 * Math.PI * 1300 * t); } save('tap.wav', b); }
{ const b = empty(0.18); sweep(b, 0, 380, 900, 0.16, 0.32); save('jump.wav', b); }
{ const b = empty(0.3); sweep(b, 0, 600, 1400, 0.16, 0.28); bell(b, 0.1, note(96), 0.18, 0.08); save('double.wav', b); }
{ const b = empty(0.3); noise(b, 0, 0.28, 0.9, 0.25, 0.6); save('slide.wav', b); }
{ const b = empty(0.14); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.5 * Math.exp(-t * 40) * Math.sin(2 * Math.PI * (110 - 200 * t) * t); } noise(b, 0, 0.06, 0.4, 0.15); save('land.wav', b); }
{ const b = empty(0.32); bell(b, 0, note(95), 0.12, 0.2); bell(b, 0.065, note(100), 0.26, 0.22); save('coin.wav', b); }
{ const b = empty(0.6); [72, 76, 79, 84].forEach((n, i) => bell(b, i * 0.06, note(n), 0.45, 0.13)); save('heart.wav', b); }
{
  const b = empty(0.35);
  for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.55 * Math.exp(-t * 18) * Math.sin(2 * Math.PI * (160 - 220 * t) * t) + 0.12 * Math.exp(-t * 10) * Math.sign(Math.sin(2 * Math.PI * 70 * t)); }
  noise(b, 0, 0.08, 0.5, 0.3);
  save('hit.wav', b);
}
{ const b = empty(0.7); sweep(b, 0, 1100, 180, 0.62, 0.22, 0); save('fall.wav', b); }
{
  const b = empty(0.45);
  let ph = 0;
  for (let i = 0; i < b.length; i++) { const t = i / RATE; const f = 220 + 260 * t + 60 * Math.sin(2 * Math.PI * 14 * t); ph += (2 * Math.PI * f) / RATE; b[i] = 0.35 * Math.exp(-t * 4) * Math.sin(ph); }
  save('spring.wav', b);
}
{ const b = empty(0.32); noise(b, 0, 0.3, 1.0, 0.12, 2); sweep(b, 0.02, 900, 1600, 0.1, 0.06); save('close.wav', b); }
{
  // the finish: a short brass-like fanfare
  const b = empty(1.6);
  const tri = (at, f, dur, vol) => { const st = Math.round(at * RATE); for (let i = 0; i < dur * RATE && st + i < b.length; i++) { const t = i / RATE; const env = Math.min(1, t / 0.01) * Math.min(1, (dur - t) / 0.08); b[st + i] += vol * env * (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(4 * Math.PI * f * t) + 0.25 * Math.sin(6 * Math.PI * f * t)); } };
  [[0, 67, 0.12], [0.13, 67, 0.12], [0.26, 67, 0.12], [0.4, 72, 0.5]].forEach(([at, n, d]) => tri(at, note(n), d, 0.13));
  [72, 76, 79, 84].forEach((n, i) => bell(b, 0.42 + i * 0.07, note(n + 12), 0.9, 0.06));
  save('win.wav', b);
}
{ const b = empty(0.9); [67, 64, 60].forEach((n, i) => sweep(b, i * 0.2, note(n), note(n) * 0.97, 0.25, 0.16, 0.2)); save('lose.wav', b); }
{ const b = empty(0.45); bell(b, 0, note(88), 0.4, 0.2); bell(b, 0.01, note(100), 0.3, 0.08); save('star.wav', b); }
{ const b = empty(0.9); [76, 79, 83, 88, 91].forEach((n, i) => bell(b, i * 0.07, note(n), 0.6, 0.12)); save('unlock.wav', b); }

/* Music — a 32-second, 120 BPM running loop: kick, snare, hi-hats, a bouncy bass, chord stabs and a hook */
{
  const bpm = 120, beat = 60 / bpm, bars = 16;
  const b = empty(bars * 4 * beat);
  const chords = [[57, 60, 64], [53, 57, 60], [55, 59, 62], [52, 55, 59]]; // Am F G Em
  const kick = (at) => { const st = Math.round(at * RATE); for (let i = 0; i < 0.18 * RATE; i++) { const t = i / RATE; b[st + i] += 0.42 * Math.exp(-t * 22) * Math.sin(2 * Math.PI * (55 + 90 * Math.exp(-t * 40)) * t); } };
  const snare = (at) => { noise(b, at, 0.14, 0.32, 0.5, 0.4); const st = Math.round(at * RATE); for (let i = 0; i < 0.1 * RATE; i++) { const t = i / RATE; b[st + i] += 0.08 * Math.exp(-t * 30) * Math.sin(2 * Math.PI * 190 * t); } };
  const hat = (at, v) => { const st = Math.round(at * RATE); let hp = 0, prev = 0; for (let i = 0; i < 0.04 * RATE; i++) { const t = i / RATE; const n = rnd() * 2 - 1; hp = n - prev; prev = n; b[st + i] += v * hp * Math.exp(-t * 90); } };
  const pluck = (at, f, dur, vol) => { const st = Math.round(at * RATE); for (let i = 0; i < dur * RATE && st + i < b.length; i++) { const t = i / RATE; const env = Math.min(1, t / 0.004) * Math.exp(-t * 7); b[st + i] += vol * env * (Math.sin(2 * Math.PI * f * t) + 0.45 * Math.sin(2 * Math.PI * 2 * f * t) * Math.exp(-t * 14)); } };
  for (let bar = 0; bar < bars; bar++) {
    const at = bar * 4 * beat;
    const ch = chords[bar % 4];
    for (let q = 0; q < 4; q++) kick(at + q * beat);
    snare(at + beat);
    snare(at + 3 * beat);
    for (let q = 0; q < 8; q++) hat(at + q * beat / 2, q % 2 ? 0.1 : 0.05);
    // bass: root on the beat, octave bounce on the off-beat
    for (let q = 0; q < 8; q++) pluck(at + q * beat / 2, note(ch[0] - 24 + (q % 2 ? 12 : 0)), 0.22, 0.16);
    // chord stabs on the off-beats
    if (bar >= 2) for (const q of [0.5, 1.5, 2.5, 3.5]) for (const n of ch) pluck(at + q * beat, note(n), 0.15, 0.035);
  }
  // the hook (from bar 4), two 4-bar phrases repeated
  const hook = [76, 0, 76, 79, 81, 0, 79, 76, 74, 0, 72, 74, 76, 0, 0, 0, 77, 0, 77, 76, 74, 0, 72, 71, 72, 0, 74, 71, 69, 0, 0, 0];
  for (let rep = 0; rep < 3; rep++) hook.forEach((n, i) => n && bell(b, (4 + rep * 4) * 4 * beat + i * (beat / 2) * 0.999, note(n), 0.35, 0.05));
  // soft fade at both ends, so the loop joins without a click
  for (let i = 0; i < 0.03 * RATE; i++) { b[i] *= i / (0.03 * RATE); b[b.length - 1 - i] *= i / (0.03 * RATE); }
  let peak = 0;
  for (const s of b) peak = Math.max(peak, Math.abs(s));
  if (peak > 0.95) for (let i = 0; i < b.length; i++) b[i] *= 0.95 / peak;
  save('music.wav', b);
}

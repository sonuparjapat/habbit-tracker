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
{ const b = empty(0.3); sweep(b, 0, 600, 1400, 0.16, 0.28); bell(b, 0.1, note(96), 0.18, 0.08); save('wings.wav', b); }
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

{ const b = empty(0.12); noise(b, 0, 0.12, 0.8, 0.45, 0.7); sweep(b, 0, 500, 760, 0.08, 0.08); save('lane.wav', b); }
{ const b = empty(0.3); noise(b, 0, 0.28, 0.9, 0.35, 0.8); sweep(b, 0, 420, 1100, 0.2, 0.16); save('turn.wav', b); }
{ const b = empty(0.5); [79, 84, 88, 91].forEach((n, i) => bell(b, i * 0.05, note(n), 0.35, 0.14)); sweep(b, 0, 300, 1200, 0.25, 0.1); save('power.wav', b); }
{ const b = empty(0.4); bell(b, 0, note(76), 0.35, 0.2); bell(b, 0, note(83), 0.35, 0.16); noise(b, 0, 0.1, 0.5, 0.4); save('block.wav', b); }
{ const b = empty(0.5); sweep(b, 0, 300, 1800, 0.35, 0.22); bell(b, 0.32, note(91), 0.18, 0.2); save('orb.wav', b); }
{ const b = empty(0.4); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.45 * Math.exp(-t * 13) * Math.sin(2 * Math.PI * (75 - 60 * t) * t); } noise(b, 0, 0.3, 0.7, 0.08); save('stone.wav', b); }
{ const b = empty(0.8); let ph = 0; for (let i = 0; i < b.length; i++) { const t = i / RATE; ph += (2 * Math.PI * (95 - 45 * t + 9 * Math.sin(2 * Math.PI * 23 * t))) / RATE; b[i] = 0.4 * Math.sin((Math.PI * t) / 0.8) * (Math.sin(ph) + 0.5 * Math.sin(2 * ph) + 0.35 * Math.sin(3 * ph)); } noise(b, 0, 0.75, 0.6, 0.12); save('roar.wav', b); }

/* Music — our own jungle chase: hand drums, a deep pulse, wooden plucks and a flute-like tune (128 BPM, 30 s) */
{
  const beat = 60 / 128, bars = 16;
  const b = empty(bars * 4 * beat);
  const drum = (at, f, vol, dec) => { const st = Math.round(at * RATE); for (let i = 0; i < 0.3 * RATE && st + i < b.length; i++) { const t = i / RATE; b[st + i] += vol * Math.exp(-t * dec) * Math.sin(2 * Math.PI * (f + f * 0.9 * Math.exp(-t * 45)) * t); } };
  const wood = (at, f, vol) => { const st = Math.round(at * RATE); for (let i = 0; i < 0.25 * RATE && st + i < b.length; i++) { const t = i / RATE; b[st + i] += vol * Math.exp(-t * 16) * (Math.sin(2 * Math.PI * f * t) + 0.35 * Math.sin(2 * Math.PI * f * 3.9 * t) * Math.exp(-t * 40)); } };
  const flute = (at, f, dur, vol) => { const st = Math.round(at * RATE); let ph = 0; for (let i = 0; i < dur * RATE && st + i < b.length; i++) { const t = i / RATE; ph += (2 * Math.PI * f * (1 + 0.006 * Math.sin(2 * Math.PI * 5.5 * t))) / RATE; const env = Math.min(1, t / 0.04) * Math.min(1, (dur - t) / 0.06); b[st + i] += vol * env * (Math.sin(ph) + 0.18 * Math.sin(2 * ph)); } };
  const roots = [50, 50, 46, 48]; // D minor: Dm Dm Bb C
  for (let bar = 0; bar < bars; bar++) {
    const at = bar * 4 * beat, root = roots[bar % 4];
    [0, 1.5, 2, 3.5].forEach((q) => drum(at + q * beat, 62, 0.4, 13));
    [0.75, 1, 2.5, 3, 3.25, 3.75].forEach((q, i) => drum(at + q * beat, i % 2 ? 210 : 165, 0.15, 24));
    if (bar % 4 === 3) [3, 3.17, 3.33, 3.5, 3.67, 3.83].forEach((q, i) => drum(at + q * beat, 230 - i * 22, 0.17, 20));
    for (let q = 0; q < 8; q++) wood(at + (q * beat) / 2, note(root - 12 + (q % 4 === 3 ? 7 : 0)), 0.15);
    if (bar >= 2) [0, 3, 7, 12, 7, 3, 10, 7].forEach((d, q) => wood(at + (q * beat) / 2 + beat / 4, note(root + 12 + d), 0.06));
  }
  const tune = [[0, 69, 1.5], [1.5, 72, 0.5], [2, 74, 1.5], [3.5, 72, 0.5], [4, 69, 2], [6.5, 65, 0.5], [7, 67, 1], [8, 70, 1.5], [9.5, 69, 0.5], [10, 67, 1], [11, 65, 1], [12, 67, 1.5], [13.5, 64, 0.5], [14, 62, 1.8]];
  for (const rep of [4, 8, 12]) for (const [q, n, d] of tune) flute(rep * 4 * beat + q * beat, note(n + (rep === 12 ? 12 : 0)), d * beat, rep === 12 ? 0.05 : 0.08);
  for (let i = 0; i < 0.03 * RATE; i++) { b[i] *= i / (0.03 * RATE); b[b.length - 1 - i] *= i / (0.03 * RATE); }
  let peak = 0;
  for (const s of b) peak = Math.max(peak, Math.abs(s));
  if (peak > 0.9) for (let i = 0; i < b.length; i++) b[i] *= 0.9 / peak;
  save('music.wav', b);
}

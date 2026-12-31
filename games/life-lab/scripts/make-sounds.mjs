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

/** A wet "bloop": the pitch jumps up like a bubble. */
function bloop(buf, at, f, dur, vol) {
  sweep(buf, at, f, f * 1.9, dur, vol, 0.05);
}

{ const b = empty(0.07); bloop(b, 0, 620, 0.06, 0.4); save('tap.wav', b); }
{ const b = empty(0.22); bloop(b, 0, 260, 0.1, 0.5); bloop(b, 0.08, 420, 0.12, 0.35); save('plant.wav', b); }
{ const b = empty(0.18); noise(b, 0, 0.05, 1.1, 0.7); noise(b, 0.08, 0.06, 1.2, 0.8); save('cut.wav', b); }
{ const b = empty(0.45); [0, 0.05, 0.1, 0.16].forEach((t, i) => bloop(b, t, 210 + i * 90, 0.12, 0.26)); noise(b, 0, 0.4, 0.25, 0.1); save('day.wav', b); }
{ const b = empty(0.6); [72, 76, 79].forEach((n, i) => bell(b, i * 0.07, note(n), 0.45, 0.24)); save('right.wav', b); }
{ const b = empty(0.5); sweep(b, 0, 300, 190, 0.2, 0.34); sweep(b, 0.2, 230, 130, 0.28, 0.34); save('wrong.wav', b); }
{ const b = empty(0.05); sweep(b, 0, 1100, 900, 0.04, 0.3); save('tick.wav', b); }
{ const b = empty(0.35); noise(b, 0, 0.2, 1.2, 0.25, 0.5); sweep(b, 0, 180, 60, 0.3, 0.55); save('hit.wav', b); }
{ const b = empty(0.6); [84, 88, 91, 96].forEach((n, i) => bell(b, i * 0.05, note(n), 0.4, 0.17)); save('gem.wav', b); }
{ const b = empty(0.5); bell(b, 0, note(84), 0.45, 0.32); bell(b, 0.05, note(91), 0.4, 0.18); save('star.wav', b); }
{ const b = empty(1.5); [67, 72, 76, 79, 84].forEach((n, i) => bell(b, i * 0.11, note(n), 0.9, 0.24)); [60, 64, 67].forEach((n) => bell(b, 0.55, note(n), 0.9, 0.12)); save('win.wav', b); }
{ const b = empty(0.9); [64, 60, 55].forEach((n, i) => bell(b, i * 0.2, note(n), 0.5, 0.26)); save('lose.wav', b); }
{ const b = empty(1.1); [72, 77, 81, 84, 89].forEach((n, i) => bell(b, i * 0.08, note(n), 0.7, 0.2)); save('unlock.wav', b); }
{ const b = empty(0.9); [0, 0.09, 0.18].forEach((t, i) => bloop(b, t, 380 + i * 160, 0.12, 0.35)); bell(b, 0.3, note(88), 0.55, 0.25); bell(b, 0.38, note(95), 0.5, 0.18); save('creature.wav', b); }

// ---------- music: a slow, curious laboratory tune with soft pads and dripping bells (32 bars of 2 s, loops) ----------
{
  const BAR = 2;
  const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 60, 64], [55, 59, 62, 66], [57, 60, 64, 71], [50, 57, 60, 65], [53, 57, 60, 67], [52, 56, 59, 62]];
  const TUNE = [[76, 0, 79, 81], [0, 77, 76, 0], [72, 0, 76, 79], [0, 74, 78, 0], [83, 81, 0, 76], [0, 77, 74, 0], [72, 74, 76, 0], [71, 0, 68, 0]];
  const len = BAR * 16;
  const b = empty(len);
  /** Adds a sound that runs over the end back in at the beginning, so the loop has no seam. */
  const wrap = (at, seconds, vol, f) => {
    const st = Math.round(at * RATE);
    for (let i = 0; i < seconds * RATE; i++) b[(st + i) % b.length] += vol * f(i / RATE);
  };
  for (let bar = 0; bar < 16; bar++) {
    const chord = CHORDS[bar % 8];
    chord.forEach((n, k) => wrap(bar * BAR, BAR + 0.6, 0.035, (t) => { const f = note(n) * (1 + (k - 1.5) * 0.0012); return Math.min(1, t / 0.5) * Math.min(1, (BAR + 0.6 - t) / 0.6) * (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t)); }));
    [0, 1.25].forEach((t0) => wrap(bar * BAR + t0, 0.7, 0.13, (t) => Math.min(1, t / 0.01) * Math.exp(-t * 5) * Math.sin(2 * Math.PI * note(chord[0] - 12) * t)));
    TUNE[bar % 8].forEach((n, i) => { if (n) wrap(bar * BAR + i * 0.5, 1.1, bar < 8 ? 0.075 : 0.06, (t) => Math.min(1, t / 0.004) * Math.exp(-t * 4) * (Math.sin(2 * Math.PI * note(n) * t) + 0.3 * Math.sin(4 * Math.PI * note(n) * t))); });
    if (bar >= 8) [0.25, 0.75, 1.25, 1.75].forEach((t0, i) => wrap(bar * BAR + t0, 0.25, 0.04, (t) => Math.exp(-t * 16) * Math.sin(2 * Math.PI * note(chord[i] + 24) * (1 + t * 0.8) * t)));
  }
  save('music.wav', b);
}

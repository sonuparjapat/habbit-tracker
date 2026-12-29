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
{ const b = empty(0.06); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.34 * Math.exp(-t * 110) * Math.sin(2 * Math.PI * 900 * t); } save('tap.wav', b); }
{ const b = empty(0.6); [67, 74, 79].forEach((n, i) => bell(b, i * 0.08, note(n), 0.42, 0.24)); save('go.wav', b); }
{ const b = empty(0.09); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.4 * Math.exp(-t * 60) * Math.sin(2 * Math.PI * (520 - 900 * t) * t); } save('rep.wav', b); }
{ const b = empty(0.16); bell(b, 0, note(76), 0.15, 0.32); save('count.wav', b); }
{ const b = empty(0.6); bell(b, 0, note(79), 0.4, 0.18); bell(b, 0.12, note(79), 0.45, 0.18); save('half.wav', b); }
{ const b = empty(1.2); bell(b, 0, note(72), 1.1, 0.2); bell(b, 0.02, note(67), 1.1, 0.14); save('rest.wav', b); }
{ const b = empty(1.8); [[0, 67], [0.12, 71], [0.24, 74], [0.38, 79], [0.38, 74], [0.62, 83], [0.62, 79]].forEach(([at, n]) => bell(b, at, note(n), 1, 0.16)); save('win.wav', b); }
{ const b = empty(1); [76, 80, 83, 88].forEach((n, i) => bell(b, i * 0.08, note(n), 0.7, 0.14)); save('badge.wav', b); }
{ const b = empty(1.6); bell(b, 0, note(60), 1.5, 0.22); bell(b, 0.01, note(67), 1.4, 0.09); save('breath.wav', b); }

/* ---- music: three loops, each made of whole bars so it repeats without a gap ---- */
/** Adds a sample generator into the loop; the tail wraps round to the start. */
const add = (b, at, dur, f) => { const st = Math.round(at * RATE), n = Math.round(dur * RATE); for (let i = 0; i < n; i++) b[(st + i) % b.length] += f(i / RATE); };
const saw = (p) => 2 * (p - Math.floor(p + 0.5));
const kick = (b, at, v) => add(b, at, 0.28, (t) => v * Math.exp(-t * 14) * Math.sin(2 * Math.PI * (48 * t + 9 * (1 - Math.exp(-t * 32)))));
const hat = (b, at, v, len = 0.05) => { let last = 0; add(b, at, len, (t) => { const n = rnd() * 2 - 1, h = n - last; last = n; return v * h * Math.exp(-t * (3 / len)); }); };
const clap = (b, at, v) => { let lp = 0; add(b, at, 0.16, (t) => { lp += 0.45 * (rnd() * 2 - 1 - lp); return v * lp * (Math.exp(-t * 26) + 0.7 * Math.exp(-Math.abs(t - 0.02) * 90)); }); };
const bass = (b, at, n, dur, v) => { const f = note(n); let lp = 0; add(b, at, dur, (t) => { lp += 0.16 * (saw(f * t) - lp); return v * (lp + 0.5 * Math.sin(2 * Math.PI * f * t)) * Math.min(1, t / 0.006) * Math.min(1, (dur - t) / 0.03); }); };
const pluck = (b, at, n, dur, v) => { const f = note(n); let lp = 0; add(b, at, dur, (t) => { lp += (0.1 + 0.5 * Math.exp(-t * 14)) * (saw(f * t) + saw(f * 1.006 * t) - lp); return v * lp * Math.min(1, t / 0.004) * Math.exp(-t * 6); }); };
const pad = (b, at, n, dur, v) => { const f = note(n); add(b, at, dur, (t) => v * (Math.sin(2 * Math.PI * f * t) + 0.5 * Math.sin(2 * Math.PI * f * 1.004 * t) + 0.22 * Math.sin(4 * Math.PI * f * t)) * Math.sin(Math.PI * Math.min(1, t / dur)) ** 0.7); };
const finish = (name, b) => { let peak = 0; for (const s of b) peak = Math.max(peak, Math.abs(s)); for (let i = 0; i < b.length; i++) b[i] = Math.tanh((b[i] / peak) * 1.3) * 0.8; save(name, b); };

{ // power: 128 beats a minute, for home workouts and cardio
  const beat = 60 / 128, bars = 16, b = empty(bars * 4 * beat);
  const chords = [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]];
  const lead = [[0, 76], [0.75, 76], [1.5, 79], [2.5, 76], [3, 74], [4, 72], [4.75, 72], [5.5, 74], [6.5, 72], [7, 69]];
  for (let bar = 0; bar < bars; bar++) {
    const at = bar * 4 * beat, ch = chords[Math.floor(bar / 1) % 4], full = bar >= 4 && bar !== 15;
    for (let q = 0; q < 4; q++) { if (bar !== 15 || q < 2) kick(b, at + q * beat, 0.95); hat(b, at + (q + 0.5) * beat, 0.22, 0.09); if (q % 2) clap(b, at + q * beat, 0.8); }
    for (let e = 0; e < 8; e++) if (e % 2) bass(b, at + (e * beat) / 2, ch[0] - 24 + 12 * (e === 7 ? 1 : 0), beat * 0.42, 0.42);
    if (full) for (const [x, i] of [[0, 0], [0.75, 1], [1.5, 2], [2.25, 1], [3, 2], [3.5, 0]]) for (const n of [ch[i], ch[(i + 1) % 3] + 12]) pluck(b, at + x * beat, n, 0.4, 0.13);
    else for (const n of ch) pad(b, at, n, 4 * beat, 0.07);
    if (bar >= 8 && bar < 15 && bar % 2 === 0) for (const [x, n] of lead) pluck(b, at + x * beat, n, 0.5, 0.17);
  }
  finish('power.wav', b);
}
{ // groove: 96 beats a minute, heavy and relaxed, for lifting
  const beat = 60 / 96, bars = 12, b = empty(bars * 4 * beat);
  const chords = [[52, 55, 59, 62], [48, 52, 55, 59], [45, 48, 52, 55], [47, 50, 54, 57]];
  for (let bar = 0; bar < bars; bar++) {
    const at = bar * 4 * beat, ch = chords[bar % 4];
    for (const x of [0, 1.5, 2.25]) kick(b, at + x * beat, 0.95);
    for (const x of [1, 3]) clap(b, at + x * beat, 0.9);
    for (let e = 0; e < 8; e++) hat(b, at + (e + (e % 2 ? 0.16 : 0)) * beat / 2, e % 2 ? 0.1 : 0.17);
    for (const [x, n, d] of [[0, 0, 0.9], [1.5, 0, 0.4], [2.25, 12, 0.3], [3, 7, 0.7]]) bass(b, at + x * beat, ch[0] - 24 + n, d * beat, 0.5);
    for (const n of ch) { pluck(b, at + 0.5 * beat, n + 12, 0.6, 0.075); pluck(b, at + 2.5 * beat, n + 12, 0.6, 0.075); }
    if (bar >= 4 && bar % 4 < 2) [[0, 71], [0.75, 74], [1.5, 76], [3, 74]].forEach(([x, n]) => pluck(b, at + x * beat, n, 0.7, 0.13));
  }
  finish('groove.wav', b);
}
{ // calm: slow pads and far bells, for yoga, stretching and breathing
  const bar = 6, bars = 8, b = empty(bar * bars);
  const chords = [[48, 55, 64, 71], [45, 52, 60, 67], [41, 48, 57, 64], [43, 50, 59, 62]];
  for (let i = 0; i < bars; i++) {
    const at = i * bar, ch = chords[i % 4];
    ch.forEach((n, k) => pad(b, at + k * 0.25, n, bar * 1.35, k ? 0.1 : 0.16));
    for (const [x, k] of [[0.8, 2], [2.4, 3], [4.1, 1]]) if ((i + k) % 3) { const f = note(ch[k] + 12); add(b, at + x, 3.2, (t) => 0.075 * Math.min(1, t / 0.02) * Math.exp(-t * 1.5) * (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(6 * Math.PI * f * t) * Math.exp(-t * 5))); }
  }
  finish('calm.wav', b);
}

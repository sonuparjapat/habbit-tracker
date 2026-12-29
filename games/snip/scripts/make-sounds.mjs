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
{ const b = empty(0.12); bell(b, 0, note(81), 0.11, 0.2); save('mark.wav', b); }
/** Paper: many tiny crackles over a soft swish. */
const paper = (b, dur, up) => { noise(b, 0, dur, 0.7, 0.5, 0.8); for (let i = 0; i < 26; i++) { const at = (up ? i : 26 - i) / 26 * dur * 0.85 * (0.8 + 0.2 * rnd()); noise(b, at, 0.012 + rnd() * 0.012, 0.35 + 0.4 * rnd(), 0.8, 0.5); } };
{ const b = empty(0.36); paper(b, 0.34, true); save('fold.wav', b); }
{ const b = empty(0.42); paper(b, 0.4, false); sweep(b, 0.02, 300, 520, 0.3, 0.05, 0); save('unfold.wav', b); }
{ const b = empty(0.22); noise(b, 0, 0.03, 1, 0.7, 0.4); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] += 0.6 * Math.exp(-t * 38) * Math.sin(2 * Math.PI * (190 - 300 * t) * t); } noise(b, 0.07, 0.05, 0.5, 0.6, 0.5); save('punch.wav', b); }
{ const b = empty(0.34); noise(b, 0, 0.32, 0.8, 0.25, 0.8); sweep(b, 0, 260, 420, 0.28, 0.06, 0); save('turn.wav', b); }
{ const b = empty(0.7); [72, 76, 79, 84].forEach((n, i) => bell(b, i * 0.07, note(n), 0.5, 0.15)); save('right.wav', b); }
{ const b = empty(0.45); sweep(b, 0, 260, 170, 0.18, 0.22, 0.5); sweep(b, 0.18, 200, 120, 0.24, 0.22, 0.5); save('wrong.wav', b); }
{ const b = empty(0.05); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.3 * Math.exp(-t * 130) * Math.sin(2 * Math.PI * 1900 * t); } save('tick.wav', b); }
{ const b = empty(0.5); noise(b, 0, 0.25, 0.9, 0.3, 0.5); sweep(b, 0, 900, 200, 0.3, 0.25, 0.3); save('hit.wav', b); }
{ const b = empty(0.45); bell(b, 0, note(88), 0.4, 0.2); bell(b, 0.01, note(100), 0.3, 0.08); save('star.wav', b); }
{ const b = empty(1.5); [[0, 67], [0.12, 72], [0.24, 76], [0.36, 79], [0.52, 84]].forEach(([at, n]) => bell(b, at, note(n), 0.9, 0.16)); save('win.wav', b); }
{ const b = empty(0.9); [67, 64, 60].forEach((n, i) => sweep(b, i * 0.2, note(n), note(n) * 0.97, 0.25, 0.16, 0.2)); save('lose.wav', b); }
{ const b = empty(0.9); [76, 79, 83, 88, 91].forEach((n, i) => bell(b, i * 0.07, note(n), 0.6, 0.12)); save('unlock.wav', b); }

/* Music — a warm, unhurried craft-table loop: soft keys, a round bass, brushes and a small music-box tune (84 BPM, 34 s) */
{
  const beat = 60 / 84, bars = 12;
  const b = empty(bars * 4 * beat);
  const key = (at, f, dur, vol) => { const st = Math.round(at * RATE); for (let i = 0; i < dur * RATE && st + i < b.length; i++) { const t = i / RATE; const env = Math.min(1, t / 0.012) * Math.exp(-t * 1.6) * Math.min(1, (dur - t) / 0.1); b[st + i] += vol * env * (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t) * Math.exp(-t * 4)); } };
  const chords = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [55, 59, 62, 65]]; // Fmaj7 Em7 Dm7 G7
  for (let bar = 0; bar < bars; bar++) {
    const at = bar * 4 * beat, ch = chords[bar % 4];
    ch.forEach((n, i) => { key(at + i * 0.03, note(n), 2.3 * beat, 0.055); key(at + 2.5 * beat + i * 0.03, note(n), 1.4 * beat, 0.04); });
    key(at, note(ch[0] - 12), 1.8 * beat, 0.16);
    key(at + 2.5 * beat, note(ch[0] - 5), 1.2 * beat, 0.11);
    for (let q = 0; q < 8; q++) noise(b, at + (q * beat) / 2 + (q % 2 ? 0.03 : 0), 0.05, q % 4 === 2 ? 0.16 : 0.06, 0.7, 0.6);
  }
  const tune = [[0, 81], [1, 84], [1.5, 83], [2.5, 79], [4, 79], [5, 83], [5.5, 81], [6.5, 76], [8, 77], [9, 81], [9.5, 84], [10.5, 81], [12, 83], [13, 79], [14, 77]];
  for (const rep of [4, 8]) for (const [q, n] of tune) bell(b, rep * 4 * beat + q * beat, note(n), 0.9, rep === 8 ? 0.05 : 0.065);
  for (let i = 0; i < 0.03 * RATE; i++) { b[i] *= i / (0.03 * RATE); b[b.length - 1 - i] *= i / (0.03 * RATE); }
  let peak = 0;
  for (const s of b) peak = Math.max(peak, Math.abs(s));
  if (peak > 0.85) for (let i = 0; i < b.length; i++) b[i] *= 0.85 / peak;
  save('music.wav', b);
}

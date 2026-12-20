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

/* Tap — a soft wooden click (buttons, menus) */
{
  const b = empty(0.06);
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    b[i] = 0.4 * Math.exp(-t * 110) * Math.sin(2 * Math.PI * 1100 * t) + 0.1 * (rnd() * 2 - 1) * Math.exp(-t * 300);
  }
  save('tap.wav', b);
}

/* Bump — the marble knocking a wooden wall */
{
  const b = empty(0.12);
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    b[i] = 0.55 * Math.exp(-t * 60) * (Math.sin(2 * Math.PI * 520 * t) + 0.5 * Math.sin(2 * Math.PI * 1310 * t)) + 0.15 * (rnd() * 2 - 1) * Math.exp(-t * 400);
  }
  save('bump.wav', b);
}

/* Fall — a falling whoosh and a soft thud (the marble drops into a hole) */
{
  const b = empty(0.6);
  let lp = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    lp += 0.1 * ((rnd() * 2 - 1) - lp);
    const tone = Math.sin(2 * Math.PI * (700 - 900 * t) * t);
    b[i] = t < 0.42 ? 0.25 * tone * (1 - t / 0.42) + 0.4 * lp * Math.sin(Math.PI * t / 0.42) : 0.5 * Math.exp(-(t - 0.42) * 30) * Math.sin(2 * Math.PI * 90 * t);
  }
  save('fall.wav', b);
}

/* Key — a little brass jingle */
{
  const b = empty(0.5);
  [88, 91, 95].forEach((n, i) => bell(b, i * 0.05, note(n), 0.35, 0.12));
  save('key.wav', b);
}

/* Win — the marble rattles into the cup, then a warm chime */
{
  const b = empty(1.6);
  [0, 0.09, 0.16, 0.21, 0.25].forEach((at, k) => {
    const st = Math.round(at * RATE);
    for (let i = 0; i < 0.05 * RATE; i++) {
      const t = i / RATE;
      b[st + i] += (0.4 - k * 0.06) * Math.exp(-t * 90) * Math.sin(2 * Math.PI * (900 + k * 60) * t);
    }
  });
  [67, 71, 74, 79].forEach((n, i) => bell(b, 0.35 + i * 0.09, note(n), 0.9, 0.2));
  save('win.wav', b);
}

/* Music — a calm 32-second woodland loop: kalimba arpeggios in D major over a soft low drone */
{
  const len = 32;
  const b = empty(len);
  const chords = [[62, 66, 69, 74], [59, 62, 66, 71], [55, 59, 62, 67], [57, 61, 64, 69]]; // D, Bm, G, A
  const kalimba = (at, f, vol) => {
    const st = Math.round(at * RATE);
    for (let i = 0; i < 1.4 * RATE && st + i < b.length; i++) {
      const t = i / RATE;
      b[st + i] += vol * Math.min(1, t / 0.004) * Math.exp(-t * 3.2) * (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 5.1 * t) * Math.exp(-t * 20));
    }
  };
  for (let bar = 0; bar < 8; bar++) {
    const ch = chords[bar % 4];
    const at = bar * 4;
    const fq = note(ch[0] - 24);
    const st = Math.round(at * RATE);
    for (let i = 0; i < 4 * RATE; i++) {
      const t = i / RATE;
      const env = Math.min(1, t / 0.6) * Math.min(1, (4 - t) / 0.6);
      b[st + i] += 0.035 * env * (Math.sin(2 * Math.PI * fq * t) + 0.3 * Math.sin(4 * Math.PI * fq * t));
    }
    [0, 2, 1, 3, 2, 1].forEach((p, k) => kalimba(at + k * 0.66, note(ch[p]), 0.07));
  }
  const tune = [74, 0, 0, 76, 78, 0, 76, 0, 74, 0, 71, 0, 0, 0, 0, 0, 79, 0, 78, 0, 76, 0, 74, 0, 76, 0, 0, 73, 74, 0, 0, 0];
  tune.forEach((n, i) => n && bell(b, i * 1.0 + 0.33, note(n), 1.0, 0.04));
  for (let i = 0; i < 0.05 * RATE; i++) { b[i] *= i / (0.05 * RATE); b[b.length - 1 - i] *= i / (0.05 * RATE); }
  save('music.wav', b);
}

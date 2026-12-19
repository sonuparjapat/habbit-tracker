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

/* Tap — a small wooden click when a tile is picked */
{
  const b = empty(0.08);
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    b[i] = 0.5 * Math.exp(-t * 90) * (Math.sin(2 * Math.PI * 1250 * t) + 0.5 * Math.sin(2 * Math.PI * 2310 * t)) + 0.08 * (rnd() * 2 - 1) * Math.exp(-t * 300);
  }
  save('tap.wav', b);
}

/* Word — a bright two-note chime when a word scores */
{
  const b = empty(0.7);
  bell(b, 0, note(79), 0.5, 0.3);
  bell(b, 0.08, note(86), 0.55, 0.28);
  bell(b, 0.16, note(91), 0.5, 0.14);
  save('word.wav', b);
}

/* Bad — a soft low "nope" (not a word) */
{
  const b = empty(0.3);
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    b[i] = 0.25 * Math.min(1, t / 0.01) * Math.exp(-t * 9) * Math.sin(2 * Math.PI * (220 - 60 * t) * t) * (1 + 0.3 * Math.sin(2 * Math.PI * 30 * t));
  }
  save('bad.wav', b);
}

/* Coin — a quick metallic ting */
{
  const b = empty(0.45);
  bell(b, 0, note(93), 0.35, 0.22);
  bell(b, 0.06, note(98), 0.4, 0.2);
  save('coin.wav', b);
}

/* Swap — a papery swish */
{
  const b = empty(0.3);
  let lp = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    lp += 0.25 * ((rnd() * 2 - 1) - lp);
    b[i] = 0.5 * lp * Math.sin(Math.PI * Math.min(1, t / 0.3));
  }
  save('swap.wav', b);
}

/* Lose — three falling notes */
{
  const b = empty(1.2);
  [67, 63, 60].forEach((n, i) => bell(b, i * 0.2, note(n), 0.8, 0.22));
  save('lose.wav', b);
}

/* Level won — rising happy arpeggio */
{
  const b = empty(1.5);
  [72, 76, 79, 84, 88].forEach((n, i) => bell(b, i * 0.11, note(n), 0.9, 0.24));
  bell(b, 0.6, note(84), 0.9, 0.16);
  save('win.wav', b);
}

/* Music — a calm 24-second loop: soft chords + a gentle melody (pentatonic) */
{
  const len = 24;
  const b = empty(len);
  const chords = [[62, 65, 69, 72], [60, 64, 67, 71], [58, 62, 65, 69], [57, 60, 64, 67]]; // Dm7, Cmaj7, Bbmaj7, Am7: a quiet library
  chords.forEach((ch, c) => {
    const at = c * 6;
    for (const n of ch) {
      const f = note(n - 12);
      const start = Math.round(at * RATE);
      for (let i = 0; i < 6 * RATE; i++) {
        const t = i / RATE;
        const env = Math.min(1, t / 1.2) * Math.min(1, (6 - t) / 1.2); // fade in/out so the loop is seamless
        b[start + i] += 0.045 * env * (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(2 * Math.PI * f * 2.003 * t));
      }
    }
  });
  const melody = [74, 77, 76, 72, 74, 69, 72, 71, 74, 77, 81, 79, 77, 76, 74, 69];
  melody.forEach((n, i) => bell(b, 0.5 + i * 1.45, note(n), 1.3, 0.07));
  // keep the very start and end silent-ish so the loop point never clicks
  for (let i = 0; i < 0.05 * RATE; i++) { b[i] *= i / (0.05 * RATE); b[b.length - 1 - i] *= i / (0.05 * RATE); }
  save('music.wav', b);
}

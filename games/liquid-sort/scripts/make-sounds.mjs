// Generates every sound and the music loop from code, so they are 100% our own (no licences needed).
// Run: node scripts/make-sounds.mjs   → writes assets/sounds/*.wav
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';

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

/* Tap — tiny soft click when a glass is picked up */
{
  const b = empty(0.07);
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    b[i] = 0.45 * Math.exp(-t * 70) * Math.sin(2 * Math.PI * (900 - 2500 * t) * t);
  }
  save('tap.wav', b);
}

/* Pour — a short gurgle of little bubbles rising in pitch */
{
  const b = empty(0.42);
  for (let k = 0; k < 9; k++) {
    const at = 0.02 + k * 0.042 + rnd() * 0.012;
    const f0 = 380 + k * 45 + rnd() * 60;
    const start = Math.round(at * RATE);
    for (let i = 0; i < 0.06 * RATE && start + i < b.length; i++) {
      const t = i / RATE;
      b[start + i] += 0.32 * Math.exp(-t * 55) * Math.sin(2 * Math.PI * (f0 + 1400 * t) * t);
    }
  }
  for (let i = 0; i < b.length; i++) b[i] += 0.03 * (rnd() * 2 - 1) * Math.exp(-(i / RATE) * 6); // a little splash
  save('pour.wav', b);
}

/* Glass done — two bright notes */
{
  const b = empty(0.6);
  bell(b, 0, note(76), 0.45, 0.32);
  bell(b, 0.09, note(83), 0.5, 0.3);
  save('done.wav', b);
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
  const chords = [[60, 64, 67, 71], [57, 60, 64, 67], [53, 57, 60, 64], [55, 59, 62, 67]]; // Cmaj7, Am7, Fmaj7, G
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
  const melody = [72, 74, 76, 79, 76, 74, 72, 69, 72, 76, 79, 81, 79, 76, 74, 72];
  melody.forEach((n, i) => bell(b, 0.5 + i * 1.45, note(n), 1.3, 0.07));
  // keep the very start and end silent-ish so the loop point never clicks
  for (let i = 0; i < 0.05 * RATE; i++) { b[i] *= i / (0.05 * RATE); b[b.length - 1 - i] *= i / (0.05 * RATE); }
  save('music.wav', b);
}

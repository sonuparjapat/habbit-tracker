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
    b[i] = 0.4 * Math.exp(-t * 110) * Math.sin(2 * Math.PI * 1300 * t) + 0.1 * (rnd() * 2 - 1) * Math.exp(-t * 300);
  }
  save('tap.wav', b);
}

/* Lift — a tiny fabric rustle (picking a piece up) */
{
  const b = empty(0.1);
  let lp = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    lp += 0.3 * ((rnd() * 2 - 1) - lp);
    b[i] = 0.35 * lp * Math.sin(Math.PI * Math.min(1, t / 0.1));
  }
  save('lift.wav', b);
}

/* Place — a soft padded "pat" (a piece laid in the hoop) */
{
  const b = empty(0.16);
  let lp = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    lp += 0.12 * ((rnd() * 2 - 1) - lp);
    b[i] = Math.min(1, t / 0.003) * Math.exp(-t * 30) * (0.5 * Math.sin(2 * Math.PI * (150 - 200 * t) * t) + 0.9 * lp);
  }
  save('place.wav', b);
}

/* Clear — a quick sewing-machine run, then a bright chime (a line stitched away) */
{
  const b = empty(0.75);
  for (let i = 0; i < 0.32 * RATE; i++) {
    const t = i / RATE;
    const stitch = (t * 38) % 1; // 38 stitches a second
    b[i] += 0.22 * Math.exp(-stitch * 18) * Math.sin(2 * Math.PI * 900 * t) * Math.sin(Math.PI * t / 0.32);
  }
  [79, 84, 88].forEach((n, i) => bell(b, 0.26 + i * 0.06, note(n), 0.45, 0.13));
  save('clear.wav', b);
}

/* Button — a little "pop" (a button collected) */
{
  const b = empty(0.22);
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    b[i] = 0.35 * Math.min(1, t / 0.002) * Math.exp(-t * 22) * Math.sin(2 * Math.PI * (500 + 1600 * t) * t);
  }
  save('button.wav', b);
}

/* Bad — a low, gentle "doesn't fit" */
{
  const b = empty(0.4);
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    b[i] = 0.28 * Math.min(1, t / 0.01) * Math.exp(-t * 8) * Math.sin(2 * Math.PI * (210 - 60 * t) * t);
  }
  save('bad.wav', b);
}

/* Win — quilt finished: a warm rising "ta-da" */
{
  const b = empty(1.6);
  [67, 72, 76, 79].forEach((n, i) => bell(b, i * 0.1, note(n), 0.9, 0.22));
  [76, 79, 84].forEach((n) => bell(b, 0.55, note(n), 1.0, 0.13));
  save('win.wav', b);
}

/* Music — a cosy 32-second loop: plucked folk guitar arpeggios in G major, a soft low pad, a music-box tune */
{
  const len = 32;
  const b = empty(len);
  const chords = [[55, 59, 62, 67], [52, 55, 59, 64], [48, 52, 55, 60], [50, 54, 57, 62]]; // G, Em, C, D
  const pluck = (at, f, vol) => {
    // Karplus-Strong string: a burst of noise through a short delay line sounds like a plucked string
    const period = Math.round(RATE / f);
    const ring = new Float32Array(period).map(() => rnd() * 2 - 1);
    const start = Math.round(at * RATE);
    let idx = 0;
    for (let i = 0; i < 1.6 * RATE && start + i < b.length; i++) {
      const next = (idx + 1) % period;
      const v = ring[idx];
      ring[idx] = 0.497 * (ring[idx] + ring[next]);
      idx = next;
      b[start + i] += vol * v;
    }
  };
  for (let bar = 0; bar < 8; bar++) {
    const ch = chords[bar % 4];
    const at = bar * 4;
    // pad
    for (const n of ch) {
      const fq = note(n - 12);
      const st = Math.round(at * RATE);
      for (let i = 0; i < 4 * RATE; i++) {
        const t = i / RATE;
        const env = Math.min(1, t / 0.8) * Math.min(1, (4 - t) / 0.8);
        b[st + i] += 0.018 * env * Math.sin(2 * Math.PI * fq * t);
      }
    }
    // arpeggio: 8 plucks a bar, up and down the chord
    const pattern = [0, 1, 2, 3, 2, 1, 2, 3];
    pattern.forEach((p, k) => pluck(at + k * 0.5, note(ch[p]), k === 0 ? 0.16 : 0.1));
  }
  const tune = [74, 0, 76, 74, 71, 0, 0, 0, 72, 0, 74, 72, 67, 0, 0, 0, 74, 0, 76, 79, 76, 0, 74, 0, 72, 71, 69, 0, 67, 0, 0, 0];
  tune.forEach((n, i) => n && bell(b, i * 1.0 + 0.25, note(n), 0.9, 0.045));
  for (let i = 0; i < 0.05 * RATE; i++) { b[i] *= i / (0.05 * RATE); b[b.length - 1 - i] *= i / (0.05 * RATE); }
  save('music.wav', b);
}

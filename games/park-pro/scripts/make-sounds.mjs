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

/* Scrape — a bumper scraping something: a short gritty noise over a dull thud */
{
  const b = empty(0.32);
  let lp = 0;
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    lp += 0.35 * ((rnd() * 2 - 1) - lp);
    const grit = lp * (0.6 + 0.4 * Math.sin(2 * Math.PI * 38 * t)) * Math.exp(-t * 9);
    b[i] = 0.55 * grit + 0.5 * Math.exp(-t * 40) * Math.sin(2 * Math.PI * 85 * t);
  }
  save('scrape.wav', b);
}

/* Beep — the reversing beeper */
{
  const b = empty(0.14);
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.004) * Math.min(1, (0.14 - t) / 0.01);
    b[i] = 0.22 * env * (Math.sin(2 * Math.PI * 1180 * t) + 0.3 * Math.sin(2 * Math.PI * 3540 * t));
  }
  save('beep.wav', b);
}

/* Tick — a soft blip while the parking ring fills */
{
  const b = empty(0.07);
  for (let i = 0; i < b.length; i++) {
    const t = i / RATE;
    b[i] = 0.25 * Math.exp(-t * 70) * Math.sin(2 * Math.PI * 1560 * t);
  }
  save('tick.wav', b);
}

/* Win — the car locks with a double chirp, then a bright chime */
{
  const b = empty(1.5);
  [0, 0.16].forEach((at) => {
    const st = Math.round(at * RATE);
    for (let i = 0; i < 0.1 * RATE; i++) {
      const t = i / RATE;
      b[st + i] += 0.3 * Math.min(1, t / 0.005) * Math.exp(-t * 25) * Math.sin(2 * Math.PI * (1700 + 900 * t) * t);
    }
  });
  [72, 76, 79, 84].forEach((n, i) => bell(b, 0.4 + i * 0.08, note(n), 0.9, 0.19));
  save('win.wav', b);
}

/* Music — a light, sunny 32-second city groove at 112 bpm: bass, electric-piano chords and a soft shaker */
{
  const bpm = 112, beat = 60 / bpm;
  const bars = 15; // 15 bars of 4 beats ≈ 32 s
  const len = bars * 4 * beat;
  const b = empty(len);
  const chords = [[60, 64, 67, 71], [57, 60, 64, 67], [62, 65, 69, 72], [55, 59, 62, 65]]; // Cmaj7, Am7, Dm7, G7
  const epiano = (at, f, dur, vol) => {
    const st = Math.round(at * RATE);
    for (let i = 0; i < dur * RATE && st + i < b.length; i++) {
      const t = i / RATE;
      const env = Math.min(1, t / 0.01) * Math.exp(-t * 2.2) * Math.min(1, (dur - t) / 0.05);
      b[st + i] += vol * env * (Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(2 * Math.PI * 2 * f * t) * Math.exp(-t * 6));
    }
  };
  const bass = (at, f, dur) => {
    const st = Math.round(at * RATE);
    for (let i = 0; i < dur * RATE && st + i < b.length; i++) {
      const t = i / RATE;
      const env = Math.min(1, t / 0.006) * Math.exp(-t * 3) * Math.min(1, (dur - t) / 0.03);
      b[st + i] += 0.16 * env * (Math.sin(2 * Math.PI * f * t) + 0.25 * Math.sin(4 * Math.PI * f * t));
    }
  };
  for (let bar = 0; bar < bars; bar++) {
    const ch = chords[bar % 4];
    const at = bar * 4 * beat;
    // chords on the off-beats: a bouncy feel
    [0.5, 1.5, 2.5, 3.5].forEach((o, k) => ch.forEach((n) => epiano(at + o * beat, note(n), beat * 0.45, k === 0 ? 0.03 : 0.022)));
    // bass: root, fifth, octave walk
    const root = note(ch[0] - 24);
    [[0, 1], [1, 1], [1.5, 1.5], [2, 1], [3, 2], [3.5, 1.5]].forEach(([o, m]) => bass(at + o * beat, root * m, beat * 0.45));
    // shaker on every eighth
    for (let e = 0; e < 8; e++) {
      const st = Math.round((at + e * beat * 0.5) * RATE);
      const vol = e % 2 ? 0.035 : 0.05;
      for (let i = 0; i < 0.05 * RATE && st + i < b.length; i++) b[st + i] += vol * (rnd() * 2 - 1) * Math.exp(-(i / RATE) * 70);
    }
  }
  // a little whistled tune on top
  const tune = [76, 0, 79, 0, 81, 79, 76, 0, 74, 0, 76, 0, 72, 0, 0, 0];
  for (let rep = 0; rep < 3; rep++) tune.forEach((n, i) => n && bell(b, (rep * 20 + 4 + i) * beat * 1.0, note(n), beat * 1.6, 0.035));
  for (let i = 0; i < 0.05 * RATE; i++) { b[i] *= i / (0.05 * RATE); b[b.length - 1 - i] *= i / (0.05 * RATE); }
  save('music.wav', b);
}

// Generates every Glow Survivors sound and the music loop from code, so they are 100% our own (no licences needed).
// Run: node scripts/make-sounds.mjs   → writes assets/sounds/*.wav
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';

const RATE = 22050;
const dir = new URL('../assets/sounds/', import.meta.url);
mkdirSync(dir, { recursive: true });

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
const empty = (s) => new Float32Array(Math.round(s * RATE));
const note = (n) => 440 * 2 ** ((n - 69) / 12);
let seed = 11;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
function bell(buf, at, freq, dur, vol) {
  const start = Math.round(at * RATE);
  for (let i = 0; i < dur * RATE && start + i < buf.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.006) * Math.exp(-t * (3.5 / dur));
    buf[start + i] += vol * env * (Math.sin(2 * Math.PI * freq * t) + 0.3 * Math.sin(4 * Math.PI * freq * t));
  }
}
function pluck(buf, at, freq, dur, vol) { // a brighter, shorter synth note for the music
  const start = Math.round(at * RATE);
  for (let i = 0; i < dur * RATE && start + i < buf.length; i++) {
    const t = i / RATE;
    const env = Math.min(1, t / 0.004) * Math.exp(-t * (5 / dur));
    const saw = 2 * ((t * freq) % 1) - 1;
    buf[start + i] += vol * env * (0.6 * saw + 0.4 * Math.sin(2 * Math.PI * freq * t));
  }
}
function kick(buf, at, vol) {
  const start = Math.round(at * RATE);
  for (let i = 0; i < 0.18 * RATE && start + i < buf.length; i++) {
    const t = i / RATE;
    buf[start + i] += vol * Math.exp(-t * 20) * Math.sin(2 * Math.PI * (45 + 90 * Math.exp(-t * 30)) * t);
  }
}
function hat(buf, at, vol) {
  const start = Math.round(at * RATE);
  for (let i = 0; i < 0.04 * RATE && start + i < buf.length; i++) buf[start + i] += vol * (rnd() * 2 - 1) * Math.exp(-(i / RATE) * 120);
}

/* Tap */
{ const b = empty(0.06); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.5 * Math.exp(-t * 90) * Math.sin(2 * Math.PI * 560 * t); } save('tap.wav', b); }
/* Shoot: a very quiet tick (it plays a lot) */
{ const b = empty(0.05); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.16 * Math.exp(-t * 80) * Math.sin(2 * Math.PI * (900 - 3000 * t) * t); } save('shoot.wav', b); }
/* Kill: a soft pop */
{ const b = empty(0.1); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.3 * Math.exp(-t * 55) * Math.sin(2 * Math.PI * (300 - 1200 * t) * t) + 0.08 * (rnd() * 2 - 1) * Math.exp(-t * 90); } save('kill.wav', b); }
/* Gem: a tiny bright chime */
{ const b = empty(0.14); bell(b, 0, note(88), 0.13, 0.2); save('gem.wav', b); }
/* Hit: the hero is hurt */
{ const b = empty(0.22); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.6 * Math.exp(-t * 18) * Math.sin(2 * Math.PI * (160 - 200 * t) * t) + 0.15 * (rnd() * 2 - 1) * Math.exp(-t * 40); } save('hit.wav', b); }
/* Level up: a rising arpeggio */
{ const b = empty(0.7); [72, 76, 79, 84].forEach((n, i) => bell(b, i * 0.07, note(n), 0.5, 0.22)); save('levelup.wav', b); }
/* Pulse: a low whoomp */
{ const b = empty(0.4); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.5 * Math.exp(-t * 9) * Math.sin(2 * Math.PI * (120 - 60 * t) * t); } save('pulse.wav', b); }
/* Zap: crackle */
{ const b = empty(0.16); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.25 * (rnd() * 2 - 1) * Math.exp(-t * 25) * (0.5 + 0.5 * Math.sin(2 * Math.PI * 900 * t)); } save('zap.wav', b); }
/* Boss: a warning growl */
{ const b = empty(1.0); for (let i = 0; i < b.length; i++) { const t = i / RATE; const env = Math.sin(Math.PI * Math.min(1, t)); b[i] = 0.5 * env * (Math.sin(2 * Math.PI * 70 * t + 6 * Math.sin(2 * Math.PI * 5 * t)) + 0.4 * Math.sin(2 * Math.PI * 140 * t)); } save('boss.wav', b); }
/* Win */
{ const b = empty(1.6); [72, 76, 79, 84, 88].forEach((n, i) => bell(b, i * 0.1, note(n), 1.1, 0.2)); save('win.wav', b); }
/* Lose: a falling tone */
{ const b = empty(1.0); for (let i = 0; i < b.length; i++) { const t = i / RATE; b[i] = 0.4 * Math.exp(-t * 3) * Math.sin(2 * Math.PI * (330 - 200 * t) * t); } save('lose.wav', b); }

/* Music: a 32-second driving loop (A minor, 120 bpm): kick, hats, bass and a pluck arpeggio */
{
  const len = 32;
  const b = empty(len);
  const beat = 0.5;
  const bass = [45, 45, 41, 41, 43, 43, 40, 40]; // A A F F G G E E (a bar each)
  const arp = [57, 60, 64, 60, 57, 60, 64, 67, 53, 57, 60, 57, 53, 57, 60, 65, 55, 59, 62, 59, 55, 59, 62, 67, 52, 55, 59, 55, 52, 55, 59, 64];
  for (let bar = 0; bar < 16; bar++) {
    const root = bass[bar % bass.length];
    for (let k = 0; k < 4; k++) {
      const at = (bar * 4 + k) * beat;
      kick(b, at, 0.55);
      hat(b, at + beat / 2, 0.12);
      pluck(b, at, note(root), 0.45, 0.16);
      pluck(b, at + beat / 2, note(root + 12), 0.2, 0.06);
    }
    for (let s = 0; s < 8; s++) pluck(b, bar * 2 + s * (beat / 4) * 1, note(arp[(bar * 8 + s) % arp.length] + 12), 0.25, 0.05);
  }
  let peak = 0; for (const v of b) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < b.length; i++) b[i] = (b[i] / peak) * 0.8;
  for (let i = 0; i < 0.04 * RATE; i++) { b[i] *= i / (0.04 * RATE); b[b.length - 1 - i] *= i / (0.04 * RATE); }
  save('music.wav', b);
}

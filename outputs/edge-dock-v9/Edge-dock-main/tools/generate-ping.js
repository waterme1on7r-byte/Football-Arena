// Generates assets/ping.wav: a soft three-note bell chime (E5, B5, E6) with a gentle room tail.
// Run with: node tools/generate-ping.js
const fs = require('node:fs');
const path = require('node:path');

const RATE = 44100;
const LENGTH = 1.9; // seconds, including the tail
const notes = [
  { at: 0.00, hz: 659.25, gain: 0.80 },  // E5
  { at: 0.17, hz: 987.77, gain: 0.72 },  // B5
  { at: 0.36, hz: 1318.51, gain: 0.62 }, // E6
];
// Bell partials: ratio, level, decay time in seconds.
const partials = [[1, 1, 0.55], [2, 0.32, 0.38], [3.01, 0.14, 0.24], [4.2, 0.07, 0.16]];

const total = Math.floor(RATE * LENGTH);
const dry = new Float32Array(total);
for (const note of notes) {
  for (const [ratio, level, decay] of partials) {
    for (const detune of [-0.8, 0.8]) { // two slightly detuned voices for shimmer
      const hz = note.hz * ratio + detune;
      for (let i = Math.floor(note.at * RATE); i < total; i++) {
        const t = i / RATE - note.at;
        const env = Math.min(1, t / 0.004) * Math.exp(-t / decay);
        if (env < 1e-4 && t > 0.05) break;
        dry[i] += Math.sin(2 * Math.PI * hz * t) * env * level * note.gain * 0.5;
      }
    }
  }
}

// Two soft echoes give a little space without a heavy reverb.
const mix = Float32Array.from(dry);
for (const [delay, level] of [[0.13, 0.32], [0.29, 0.18], [0.47, 0.09]]) {
  const offset = Math.floor(delay * RATE);
  for (let i = offset; i < total; i++) mix[i] += dry[i - offset] * level;
}

// Fade out and normalise to about -3 dB.
const fade = Math.floor(RATE * 0.25);
let peak = 0;
for (let i = 0; i < total; i++) {
  if (i > total - fade) mix[i] *= (total - i) / fade;
  peak = Math.max(peak, Math.abs(mix[i]));
}
const scale = 0.7 / peak;

const data = Buffer.alloc(total * 2);
for (let i = 0; i < total; i++) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix[i] * scale)) * 32767), i * 2);
const header = Buffer.alloc(44);
header.write('RIFF', 0); header.writeUInt32LE(36 + data.length, 4); header.write('WAVEfmt ', 8);
header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
header.writeUInt32LE(RATE, 24); header.writeUInt32LE(RATE * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
header.write('data', 36); header.writeUInt32LE(data.length, 40);
const out = path.join(__dirname, '..', 'assets', 'ping.wav');
fs.writeFileSync(out, Buffer.concat([header, data]));
console.log('Wrote', out, (header.length + data.length) / 1024 | 0, 'KB');

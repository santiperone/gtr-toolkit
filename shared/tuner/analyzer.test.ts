import { describe, expect, it } from 'vitest';
import { PitchAnalyzer } from './analyzer';
import { midiToFreq, parseNote } from './notes';

/** How each app feeds the analyzer. */
const RIGS = [
  { name: 'web', sr: 48000, fps: 30, buffer: 4096 },
  { name: 'native', sr: 24000, fps: 20, buffer: 2048 },
];

function rng(seed: number) {
  let s = seed;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32) * 2 - 1;
}

/** Karplus–Strong pluck (upper harmonics die first, like a real string) plus room noise. */
function pluck(sr: number, freq: number, seconds: number, peak: number, noiseRms: number) {
  const rnd = rng(7);
  const n = Math.floor(sr * seconds);
  const clean = new Float32Array(n);
  const N = Math.floor(sr / freq - 0.5);
  for (let i = 0; i < N; i++) clean[i] = rnd();
  const loss = Math.pow(0.001, 1 / (6 * freq));
  for (let i = N; i < n; i++) clean[i] = loss * 0.5 * (clean[i - N] + clean[Math.max(0, i - N - 1)]);
  let max = 0;
  for (const v of clean) max = Math.max(max, Math.abs(v));
  const noisy = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    clean[i] = (clean[i] / max) * peak;
    noisy[i] = clean[i] + rnd() * noiseRms * Math.sqrt(3);
  }
  // The integer delay line plus the 2-tap average sets the true pitch.
  return { clean, noisy, actualFreq: sr / (N + 0.5) };
}

function rmsAt(sig: Float32Array, end: number, len: number) {
  let e = 0;
  for (let i = Math.max(0, end - len); i < end; i++) e += sig[i] * sig[i];
  return Math.sqrt(e / len);
}

type Rig = (typeof RIGS)[number];

/** Feeds the signal through the analyzer frame by frame, like the apps do. */
function run(rig: Rig, sig: Float32Array, an: PitchAnalyzer, leadInMs = 1000) {
  const out: { t: number; midi: number | null }[] = [];
  for (let end = rig.buffer; end <= sig.length; end += rig.sr / rig.fps) {
    const e = Math.floor(end);
    const t = (e / rig.sr) * 1000;
    out.push({ t: t - leadInMs, midi: an.process(sig.subarray(e - rig.buffer, e), rig.sr, t) });
  }
  return out;
}

const guitar = () => new PitchAnalyzer(midiToFreq(parseNote('E2')) * 0.6, midiToFreq(parseNote('E4')) * 2.2);

function withLeadIn(sr: number, sig: Float32Array, noise: number, seconds = 1) {
  const rnd = rng(3);
  const lead = Math.floor(sr * seconds);
  const out = new Float32Array(lead + sig.length);
  for (let i = 0; i < lead; i++) out[i] = rnd() * noise * Math.sqrt(3);
  out.set(sig, lead);
  return out;
}

for (const rig of RIGS) {
  describe(`PitchAnalyzer sustain (${rig.name}, ${rig.sr / 1000} kHz)`, () => {
    // Loud close pluck, normal pluck, and a quiet pluck in a quiet room (iPhone mic, no AGC).
    const levels = [
      { peak: 0.3, noise: 0.0005 },
      { peak: 0.05, noise: 0.0005 },
      { peak: 0.01, noise: 0.0001 },
    ];
    for (const { peak, noise } of levels) {
      for (const note of ['E2', 'A2', 'G3', 'E4']) {
        it(`${note} at peak ${peak}: follows the string until it fades, within 3 cents`, () => {
          const { clean, noisy, actualFreq } = pluck(rig.sr, midiToFreq(parseNote(note)), 6, peak, noise);
          const frames = run(rig, withLeadIn(rig.sr, noisy, noise), guitar());

          // The string has "faded" once it is within 10 dB of the noise or below ~ -64 dBFS.
          const audible = Math.max(noise * 3.16, 0.0006);
          let fadeMs = 0;
          for (let end = rig.buffer; end <= clean.length; end += rig.sr / rig.fps) {
            if (rmsAt(clean, Math.floor(end), rig.buffer) >= audible) fadeMs = (end / rig.sr) * 1000;
          }

          const after = frames.filter((f) => f.t >= 150 && f.t <= fadeMs - 150);
          expect(fadeMs).toBeGreaterThan(300);
          const dropped = after.filter((f) => f.midi === null).length;
          expect(dropped, `dropped ${dropped}/${after.length} frames before the string faded (${fadeMs.toFixed(0)} ms)`).toBe(0);

          const target = 69 + 12 * Math.log2(actualFreq / 440);
          const worst = Math.max(...after.map((f) => Math.abs((f.midi! - target) * 100)));
          expect(worst).toBeLessThan(3);
        });
      }
    }
  });

  describe(`PitchAnalyzer silence (${rig.name})`, () => {
    for (const noise of [0.0005, 0.01]) {
      it(`shows nothing for room noise at rms ${noise}`, () => {
        const rnd = rng(11);
        const sig = new Float32Array(rig.sr * 5).map(() => rnd() * noise * Math.sqrt(3));
        expect(run(rig, sig, guitar(), 0).every((f) => f.midi === null)).toBe(true);
      });
    }
  });
}

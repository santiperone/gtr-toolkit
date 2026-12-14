import { describe, expect, it } from 'vitest';
import { PitchDetector } from './pitch';
import { centsBetween, midiToFreq, parseNote, prettyLabel } from './notes';
import { PitchTracker, pickString } from './tracker';

const SR = 48000;

function pluck(freq: number, n = 4096, noise = 0): Float32Array {
  // Harmonic-rich tone (strong 2nd/3rd harmonics) like a real string.
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const ph = (2 * Math.PI * freq * i) / SR;
    buf[i] = 0.3 * Math.sin(ph) + 0.35 * Math.sin(2 * ph + 0.3) + 0.2 * Math.sin(3 * ph + 1) + 0.1 * Math.sin(4 * ph);
    if (noise) buf[i] += (Math.random() * 2 - 1) * noise;
  }
  return buf;
}

describe('PitchDetector', () => {
  const det = new PitchDetector();
  const cases = ['B0', 'E1', 'E2', 'A2', 'D3', 'G3', 'B3', 'E4', 'A4', 'E5'];

  for (const name of cases) {
    it(`detects ${name} within 2 cents`, () => {
      const f = midiToFreq(parseNote(name));
      const r = det.detect(pluck(f, 4096, 0.02), SR, { minFreq: 25, maxFreq: 1400 });
      expect(r).not.toBeNull();
      expect(Math.abs(centsBetween(r!.freq, f))).toBeLessThan(2);
    });
  }

  it('detects slight detuning', () => {
    const target = midiToFreq(parseNote('A2'));
    const f = target * Math.pow(2, -12 / 1200);
    const r = det.detect(pluck(f), SR, { minFreq: 40, maxFreq: 1400 })!;
    expect(centsBetween(r.freq, target)).toBeCloseTo(-12, 0);
  });

  it('ignores silence and noise', () => {
    expect(det.detect(new Float32Array(4096), SR, { minFreq: 40, maxFreq: 1400 })).toBeNull();
    const noise = new Float32Array(4096).map(() => (Math.random() * 2 - 1) * 0.3);
    expect(det.detect(noise, SR, { minFreq: 40, maxFreq: 1400 })).toBeNull();
  });
});

describe('notes', () => {
  it('parses note names', () => {
    expect(parseNote('A4')).toBe(69);
    expect(parseNote('E2')).toBe(40);
    expect(parseNote('Eb2')).toBe(39);
    expect(parseNote('C#2')).toBe(37);
    expect(parseNote('B0')).toBe(23);
  });
  it('formats labels', () => {
    expect(prettyLabel('Eb2')).toBe('E♭');
    expect(prettyLabel('C#3')).toBe('C♯');
    expect(prettyLabel('B3')).toBe('B');
  });
});

describe('tracker', () => {
  it('rejects single-frame octave glitches', () => {
    const tr = new PitchTracker();
    let out = 0;
    [45, 45, 57, 45, 45].forEach((m, i) => (out = tr.push(m, i * 30)!));
    expect(out).toBeCloseTo(45, 1);
  });
  it('drops the reading after silence', () => {
    const tr = new PitchTracker();
    tr.push(45, 0);
    expect(tr.push(null, 100)).not.toBeNull();
    expect(tr.push(null, 1000)).toBeNull();
  });
  it('picks strings with hysteresis', () => {
    const strings = [40, 45, 50];
    expect(pickString(44, strings, null)).toBe(1);
    expect(pickString(42.6, strings, 0)).toBe(0);
    expect(pickString(43.5, strings, 0)).toBe(1);
  });
});

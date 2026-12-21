import { describe, expect, it } from 'vitest';
import { parseNote } from './notes';
import { detectionRange, formatCents, TunerReader } from './reading';

const names = 'E2 A2 D3 G3 B3 E4'.split(' ');
const guitar = () => new TunerReader({ strings: names.map(parseNote), names, auto: true, selected: null, a4: 440 });

describe('TunerReader', () => {
  it('follows the nearest string in auto mode', () => {
    const r = guitar().read(45 - 0.12, 0)!;
    expect(r.label).toBe('A');
    expect(r.stringIndex).toBe(1);
    expect(r.cents).toBeCloseTo(-12, 6);
    expect(r.state).toBe('close');
    expect(r.hint).toBe('Tune up');
  });

  it('locks onto the selected string in manual mode', () => {
    const reader = guitar();
    reader.config.auto = false;
    reader.config.selected = 0; // low E, while playing an A
    const r = reader.read(45, 0)!;
    expect(r.label).toBe('E');
    expect(r.x).toBe(1);
    expect(r.hint).toBe('Way too high — tune down');
  });

  it('marks a string tuned after holding in tune, once', () => {
    const reader = guitar();
    expect(reader.read(45, 0)!.justTuned).toBe(false);
    expect(reader.read(45, 700)!.justTuned).toBe(true);
    expect(reader.read(45, 800)!.justTuned).toBe(false);
    expect(reader.tuned.has(1)).toBe(true);
  });

  it('unmarks a string that drifts out of tune', () => {
    const reader = guitar();
    reader.read(45, 0);
    reader.read(45, 700);
    reader.read(45.3, 800);
    reader.read(45.3, 1300);
    expect(reader.tuned.has(1)).toBe(false);
  });

  it('works chromatically', () => {
    const reader = new TunerReader({ strings: [], names: [], auto: true, selected: null, a4: 440 });
    const r = reader.read(61.03, 0)!;
    expect(r.label).toBe('C♯');
    expect(r.octave).toBe(4);
    expect(r.state).toBe('good');
  });

  it('formats cents and ranges', () => {
    expect(formatCents(-12.4)).toBe('−12');
    expect(formatCents(0.2)).toBe('0');
    const { minFreq, maxFreq } = detectionRange([40, 64], 440);
    expect(minFreq).toBeCloseTo(82.41 * 0.6, 1);
    expect(maxFreq).toBeCloseTo(329.63 * 2.2, 0);
  });
});

import { describe, expect, it } from 'vitest';
import {
  applyPreset,
  clickFor,
  defaultAccents,
  defaultGrouping,
  groupingsFor,
  isBarAudible,
  MetronomeSettings,
  TapTempo,
  tempoName,
} from './pattern';

const base: MetronomeSettings = {
  bpm: 120,
  beats: 4,
  noteValue: 4,
  grouping: null,
  accents: defaultAccents(4, null),
  subdivision: 1,
  sound: 'soft',
  volume: 0.8,
  gap: { enabled: false, play: 2, mute: 2 },
};

describe('groupings', () => {
  it('lists compositions of 2s and 3s', () => {
    expect(groupingsFor(7)).toEqual([
      [2, 2, 3],
      [2, 3, 2],
      [3, 2, 2],
    ]);
    expect(groupingsFor(5)).toEqual([
      [2, 3],
      [3, 2],
    ]);
    expect(groupingsFor(3)).toEqual([]);
  });
  it('accents group starts', () => {
    expect(defaultAccents(7, [2, 2, 3])).toEqual(['accent', 'normal', 'accent', 'normal', 'accent', 'normal', 'normal']);
  });
  it('picks sensible defaults', () => {
    expect(defaultGrouping(7, 8)).toEqual([2, 2, 3]);
    expect(defaultGrouping(9, 8)).toEqual([3, 3, 3]);
    expect(defaultGrouping(4, 4)).toBeNull();
  });
});

describe('practice', () => {
  it('backbeat plays only 2 and 4', () => {
    const accents = applyPreset('backbeat', 4, null);
    const s = { ...base, accents };
    expect([0, 1, 2, 3].map((b) => clickFor(s, b, 0, 0))).toEqual([null, 'normal', null, 'normal']);
  });
  it('last plays only 4', () => {
    expect(applyPreset('last', 4, null)).toEqual(['mute', 'mute', 'mute', 'normal']);
  });
  it('subdivisions follow the beat mute', () => {
    const s = { ...base, subdivision: 2 as const, accents: applyPreset('backbeat', 4, null) };
    expect(clickFor(s, 0, 1, 0)).toBeNull();
    expect(clickFor(s, 1, 1, 0)).toBe('sub');
  });
  it('gap trainer mutes bars', () => {
    const gap = { enabled: true, play: 2, mute: 1 };
    expect([0, 1, 2, 3, 4, 5].map((b) => isBarAudible(b, gap))).toEqual([true, true, false, true, true, false]);
  });
});

describe('tap tempo', () => {
  it('averages taps', () => {
    const t = new TapTempo();
    expect(t.tap(0)).toBeNull();
    t.tap(500);
    expect(t.tap(1000)).toBe(120);
  });
  it('resets after a pause', () => {
    const t = new TapTempo();
    t.tap(0);
    t.tap(500);
    expect(t.tap(5000)).toBeNull();
  });
  it('names tempos', () => {
    expect(tempoName(120)).toBe('Allegro');
    expect(tempoName(60)).toBe('Adagio');
  });
});

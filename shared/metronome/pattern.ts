export type Accent = 'accent' | 'normal' | 'mute';
export type ClickLevel = 'accent' | 'normal' | 'sub';
export type Subdivision = 1 | 2 | 3 | 4;

export interface GapSettings {
  enabled: boolean;
  /** Bars played with sound. */
  play: number;
  /** Bars muted afterwards. */
  mute: number;
}

export interface MetronomeSettings {
  bpm: number;
  beats: number;
  noteValue: 2 | 4 | 8 | 16;
  /** e.g. [2,2,3] for 7/8. null = no grouping (accent on 1 only). */
  grouping: number[] | null;
  accents: Accent[];
  subdivision: Subdivision;
  sound: string;
  volume: number;
  gap: GapSettings;
}

export const MIN_BPM = 20;
export const MAX_BPM = 300;
export const MAX_BEATS = 16;

export function clampBpm(bpm: number): number {
  return Math.min(MAX_BPM, Math.max(MIN_BPM, Math.round(bpm)));
}

export function defaultAccents(beats: number, grouping: number[] | null): Accent[] {
  const accents: Accent[] = Array(beats).fill('normal');
  accents[0] = 'accent';
  if (grouping) {
    let i = 0;
    for (const g of grouping) {
      if (i < beats) accents[i] = 'accent';
      i += g;
    }
  }
  return accents;
}

/** All ways to split `beats` into groups of 2 and 3, e.g. 7 → 2+2+3, 2+3+2, 3+2+2. */
export function groupingsFor(beats: number): number[][] {
  if (beats < 4) return [];
  const out: number[][] = [];
  const walk = (left: number, acc: number[]) => {
    if (left === 0) return void out.push(acc);
    if (left >= 2) walk(left - 2, [...acc, 2]);
    if (left >= 3) walk(left - 3, [...acc, 3]);
  };
  walk(beats, []);
  return out;
}

export function groupingLabel(g: number[] | null): string {
  return g ? g.join('+') : 'None';
}

/** Default grouping for odd meters in eighths (5/8, 7/8, ...), otherwise none. */
export function defaultGrouping(beats: number, noteValue: number): number[] | null {
  if (noteValue < 8 || beats < 5) return null;
  if (beats % 3 === 0 && beats > 3) return Array(beats / 3).fill(3);
  const opts = groupingsFor(beats);
  return opts.length ? opts[0] : null;
}

export function isBarAudible(bar: number, gap: GapSettings): boolean {
  if (!gap.enabled || gap.mute <= 0) return true;
  const cycle = gap.play + gap.mute;
  return bar % cycle < gap.play;
}

/** What should sound at a given step; null = silent. */
export function clickFor(settings: MetronomeSettings, beat: number, sub: number, bar: number): ClickLevel | null {
  if (!isBarAudible(bar, settings.gap)) return null;
  const accent = settings.accents[beat] ?? 'normal';
  if (accent === 'mute') return null;
  if (sub > 0) return 'sub';
  return accent;
}

export type PracticePreset = 'all' | 'backbeat' | 'one' | 'last';

export function applyPreset(preset: PracticePreset, beats: number, grouping: number[] | null): Accent[] {
  const base = defaultAccents(beats, grouping);
  switch (preset) {
    case 'all':
      return base;
    case 'backbeat':
      return base.map((_, i) => (i % 2 === 1 ? 'normal' : 'mute'));
    case 'one':
      return base.map((_, i) => (i === 0 ? 'accent' : 'mute'));
    case 'last':
      return base.map((_, i) => (i === beats - 1 ? 'normal' : 'mute'));
  }
}

export function nextAccent(a: Accent): Accent {
  return a === 'accent' ? 'normal' : a === 'normal' ? 'mute' : 'accent';
}

const TEMPO_NAMES: [number, string][] = [
  [40, 'Grave'],
  [55, 'Largo'],
  [66, 'Adagio'],
  [76, 'Andante'],
  [108, 'Moderato'],
  [120, 'Allegretto'],
  [156, 'Allegro'],
  [176, 'Vivace'],
  [200, 'Presto'],
  [Infinity, 'Prestissimo'],
];

export function tempoName(bpm: number): string {
  return TEMPO_NAMES.find(([max]) => bpm < max)![1];
}

export class TapTempo {
  private taps: number[] = [];

  /** Returns the averaged BPM once there are at least two taps. */
  tap(nowMs: number): number | null {
    const last = this.taps[this.taps.length - 1];
    if (last !== undefined && nowMs - last > 2000) this.taps = [];
    this.taps.push(nowMs);
    if (this.taps.length > 6) this.taps.shift();
    if (this.taps.length < 2) return null;
    const span = this.taps[this.taps.length - 1] - this.taps[0];
    return clampBpm(60000 / (span / (this.taps.length - 1)));
  }
}

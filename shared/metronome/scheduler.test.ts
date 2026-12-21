import { describe, expect, it } from 'vitest';
import { applyPreset, defaultAccents, type MetronomeSettings } from './pattern';
import { MetronomeScheduler } from './scheduler';

function settings(over: Partial<MetronomeSettings> = {}): MetronomeSettings {
  return {
    bpm: 120,
    beats: 4,
    noteValue: 4,
    grouping: null,
    accents: defaultAccents(4, null),
    subdivision: 1,
    sound: 'soft',
    volume: 1,
    gap: { enabled: false, play: 2, mute: 2 },
    ...over,
  };
}

/** Drives the scheduler with a jittery fake timer, like a busy JS thread. */
function runFor(sched: MetronomeScheduler, seconds: number, from = 0) {
  const clicks = [];
  let now = from;
  let seed = 1;
  while (now < from + seconds) {
    clicks.push(...sched.advance(now, 0.15));
    seed = (seed * 1664525 + 1013904223) >>> 0;
    now += 0.01 + (seed / 2 ** 32) * 0.08; // 10–90 ms between ticks
  }
  return clicks;
}

describe('MetronomeScheduler', () => {
  it('stays sample-exact with no drift over 10 minutes despite timer jitter', () => {
    const s = settings({ bpm: 133, subdivision: 3 });
    const sched = new MetronomeScheduler(() => s);
    sched.start(0, 0);
    const clicks = runFor(sched, 600);
    const step = 60 / 133 / 3;
    const worst = Math.max(...clicks.map((c, i) => Math.abs(c.time - i * step)));
    expect(clicks.length).toBeGreaterThanOrEqual(3990);
    expect(worst * 48000).toBeLessThan(0.01); // well under one sample at 48 kHz
  });

  it('never schedules in the past and never skips or repeats a step', () => {
    const sched = new MetronomeScheduler(() => settings());
    sched.start(0);
    const clicks = runFor(sched, 30);
    for (let i = 1; i < clicks.length; i++) expect(clicks[i].time - clicks[i - 1].time).toBeCloseTo(0.5, 9);
  });

  it('changes tempo at the next step without a gap or jump', () => {
    const s = settings({ bpm: 120 });
    const sched = new MetronomeScheduler(() => s);
    sched.start(0, 0);
    const before = runFor(sched, 5);
    s.bpm = 60;
    const after = runFor(sched, 5, 5);
    const last = before[before.length - 1].time;
    expect(after[0].time - last).toBeCloseTo(0.5, 9); // the pending step keeps its time
    expect(after[1].time - after[0].time).toBeCloseTo(1, 9);
  });

  it('counts beats, subdivisions and bars', () => {
    const s = settings({ beats: 3, subdivision: 2 });
    const sched = new MetronomeScheduler(() => s);
    sched.start(0, 0);
    const c = sched.advance(0, 3.01).map((x) => `${x.bar}:${x.beat}.${x.sub}`);
    expect(c.slice(0, 8)).toEqual(['0:0.0', '0:0.1', '0:1.0', '0:1.1', '0:2.0', '0:2.1', '1:0.0', '1:0.1']);
  });

  it('applies practice accents (2 & 4)', () => {
    const s = settings({ accents: applyPreset('backbeat', 4, null) });
    const sched = new MetronomeScheduler(() => s);
    sched.start(0, 0);
    expect(sched.advance(0, 1.9).map((x) => x.level)).toEqual([null, 'normal', null, 'normal']);
  });

  it('rewinds to a cancelled click and continues seamlessly', () => {
    const s = settings({ beats: 3 });
    const sched = new MetronomeScheduler(() => s);
    sched.start(0, 0);
    const far = sched.advance(0, 60); // scheduled a minute ahead (screen locked)
    const keep = far.filter((c) => c.time < 10);
    const firstCancelled = far.find((c) => c.time >= 10)!;
    sched.rewindTo(firstCancelled);
    const resumed = sched.advance(10, 0.15);
    expect(resumed[0]).toEqual(firstCancelled);
    expect(resumed[0].time - keep[keep.length - 1].time).toBeCloseTo(0.5, 9);
  });

  it('resyncs instead of bursting after being suspended', () => {
    const sched = new MetronomeScheduler(() => settings());
    sched.start(0, 0);
    sched.advance(0, 0.15);
    const burst = sched.advance(60, 0.15);
    expect(burst.length).toBeLessThanOrEqual(1);
    expect(burst[0]?.time ?? 61).toBeGreaterThanOrEqual(60);
  });
});

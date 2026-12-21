import { freqToMidi } from './notes';
import { PitchDetector } from './pitch';
import { PitchTracker } from './tracker';

/**
 * Level gate (~ -66 dBFS). Kept very low on purpose: iOS mics run without AGC and are
 * quiet, and a decaying string must stay audible. Noise is rejected by YIN's
 * periodicity check, not by level.
 */
const MIN_RMS = 0.0005;
/** Stricter YIN threshold to start a note, looser to keep following one. */
const START_THRESHOLD = 0.15;
const SUSTAIN_THRESHOLD = 0.3;

/** Per-frame pitch pipeline: level gate → YIN → smoothing. */
export class PitchAnalyzer {
  private detector = new PitchDetector();
  private tracker = new PitchTracker();
  private current: number | null = null;

  constructor(
    public minFreq: number,
    public maxFreq: number,
    public a4 = 440,
  ) {}

  /** `buf` holds the most recent samples; returns the smoothed pitch as fractional MIDI or null. */
  process(buf: Float32Array, sampleRate: number, nowMs: number): number | null {
    const tauMax = Math.ceil(sampleRate / this.minFreq);
    // Window: at least two periods of the lowest note, and at least 32 ms.
    const len = Math.min(buf.length, tauMax + Math.max(tauMax, Math.round(sampleRate * 0.032)));
    const following = this.current !== null;
    const r = this.detector.detect(buf.subarray(buf.length - len), sampleRate, {
      minFreq: this.minFreq,
      maxFreq: this.maxFreq,
      minRms: MIN_RMS,
      threshold: following ? SUSTAIN_THRESHOLD : START_THRESHOLD,
    });

    let midi = r ? freqToMidi(r.freq, this.a4) : null;
    // A loose-threshold hit is only trusted if it stays on the note we're following.
    if (midi !== null && following && r!.clarity < 1 - START_THRESHOLD && Math.abs(midi - this.current!) > 0.75) midi = null;

    this.current = this.tracker.push(midi, nowMs);
    return this.current;
  }

  reset() {
    this.tracker.reset();
    this.current = null;
  }
}

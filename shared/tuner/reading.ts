import { midiToFreq, noteName, noteOctave, prettyLabel } from './notes';
import { pickString } from './tracker';

export type TuneState = 'good' | 'close' | 'off';

export const IN_TUNE_CENTS = 4;
export const CLOSE_CENTS = 15;
const TUNED_HOLD_MS = 600;
const UNTUNE_MS = 400;

export const STATE_COLORS: Record<TuneState, string> = { good: '#1fd38f', close: '#f5c451', off: '#ff6b5b' };

export interface Reading {
  /** Target note label, e.g. "A" or "E♭". */
  label: string;
  octave: number;
  cents: number;
  /** Needle position, clamped to -1…1 (±50 cents). */
  x: number;
  state: TuneState;
  hz: number;
  /** Active string index, or null in chromatic mode. */
  stringIndex: number | null;
  /** True on the frame a string becomes tuned (for haptics). */
  justTuned: boolean;
  hint: string;
}

export interface ReaderConfig {
  /** MIDI notes of the strings; empty = chromatic. */
  strings: number[];
  /** Display names of the strings, e.g. ["E2", "A2", …]. */
  names: string[];
  auto: boolean;
  /** Manually selected string (manual mode). */
  selected: number | null;
  a4: number;
}

/** Frequency search range for the detector, from the instrument's strings. */
export function detectionRange(strings: number[], a4: number): { minFreq: number; maxFreq: number } {
  if (!strings.length) return { minFreq: 28, maxFreq: 2000 };
  const lo = midiToFreq(Math.min(...strings), a4);
  const hi = midiToFreq(Math.max(...strings), a4);
  return { minFreq: Math.max(25, lo * 0.6), maxFreq: Math.min(2000, hi * 2.2) };
}

/**
 * Turns a smoothed pitch into what the UI shows: target note, cents, colour state,
 * which string, and which strings have been tuned (held in tune for a moment).
 */
export class TunerReader {
  readonly tuned = new Set<number>();
  /** String the auto mode is currently following. */
  current: number | null = null;
  private inTuneSince: number | null = null;
  private offSince: number | null = null;

  constructor(public config: ReaderConfig) {}

  reset() {
    this.tuned.clear();
    this.current = null;
    this.inTuneSince = this.offSince = null;
  }

  get chromatic() {
    return this.config.strings.length === 0;
  }

  get allTuned() {
    return !this.chromatic && this.tuned.size === this.config.strings.length;
  }

  idleHint(listening: boolean, resumable = false): string {
    if (!listening) return resumable ? 'Tap to resume tuning' : 'Tap to start tuning';
    if (this.allTuned) return 'All strings in tune!';
    return this.chromatic ? 'Play any note to start tuning' : 'Play any string to start tuning';
  }

  read(midi: number | null, now: number): Reading | null {
    if (midi === null) {
      this.inTuneSince = this.offSince = null;
      if (this.config.auto) this.current = null;
      return null;
    }
    const { strings, names, auto, selected, a4 } = this.config;

    let target: number;
    let label: string;
    let stringIndex: number | null = null;
    if (this.chromatic) {
      target = Math.round(midi);
      label = noteName(target);
    } else {
      stringIndex = auto ? pickString(midi, strings, this.current) : (selected ?? pickString(midi, strings, null));
      this.current = stringIndex;
      target = strings[stringIndex];
      label = prettyLabel(names[stringIndex]);
    }

    const cents = (midi - target) * 100;
    const abs = Math.abs(cents);
    const state: TuneState = abs <= IN_TUNE_CENTS ? 'good' : abs <= CLOSE_CENTS ? 'close' : 'off';

    let justTuned = false;
    if (stringIndex !== null) {
      if (state === 'good') {
        this.offSince = null;
        this.inTuneSince ??= now;
        if (now - this.inTuneSince > TUNED_HOLD_MS && !this.tuned.has(stringIndex)) {
          this.tuned.add(stringIndex);
          justTuned = true;
        }
      } else {
        this.inTuneSince = null;
        if (abs > 10) {
          this.offSince ??= now;
          if (now - this.offSince > UNTUNE_MS) this.tuned.delete(stringIndex);
        }
      }
    }

    let hint: string;
    if (state === 'good') hint = this.allTuned ? 'All strings in tune!' : 'In tune';
    else if (abs > 50) hint = cents < 0 ? 'Way too low — tune up' : 'Way too high — tune down';
    else hint = cents < 0 ? 'Tune up' : 'Tune down';

    return {
      label,
      octave: noteOctave(target),
      cents,
      x: Math.max(-1, Math.min(1, cents / 50)),
      state,
      hz: midiToFreq(midi, a4),
      stringIndex,
      justTuned,
      hint,
    };
  }
}

export function formatCents(cents: number): string {
  const abs = Math.abs(cents);
  return abs < 0.5 ? '0' : `${cents > 0 ? '+' : '−'}${Math.round(abs)}`;
}

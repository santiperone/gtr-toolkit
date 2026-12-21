/**
 * Turns noisy per-frame pitch estimates (in fractional MIDI units) into a stable reading.
 * A short median window rejects octave glitches; an EMA smooths the needle.
 */
export class PitchTracker {
  private window: number[] = [];
  private smoothed: number | null = null;
  private lastHit = -Infinity;

  constructor(
    private windowSize = 5,
    private alpha = 0.3,
    private holdMs = 450,
  ) {}

  push(midi: number | null, nowMs: number): number | null {
    if (midi === null) {
      if (nowMs - this.lastHit > this.holdMs) this.reset();
      return this.smoothed;
    }
    this.lastHit = nowMs;

    // A big jump means a new note: start fresh instead of gliding there.
    if (this.window.length && Math.abs(midi - median(this.window)) > 1.5) {
      this.window = [];
      this.smoothed = null;
    }
    this.window.push(midi);
    if (this.window.length > this.windowSize) this.window.shift();

    const m = median(this.window);
    this.smoothed = this.smoothed === null ? m : this.smoothed + this.alpha * (m - this.smoothed);
    return this.smoothed;
  }

  reset() {
    this.window = [];
    this.smoothed = null;
  }
}

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  const mid = s.length >> 1;
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Picks the closest string, sticking with the current one unless another is clearly closer. */
export function pickString(midi: number, strings: number[], current: number | null): number {
  let best = 0;
  for (let i = 1; i < strings.length; i++) {
    if (Math.abs(midi - strings[i]) < Math.abs(midi - strings[best])) best = i;
  }
  if (current !== null && current < strings.length && current !== best) {
    const margin = Math.abs(midi - strings[current]) - Math.abs(midi - strings[best]);
    if (margin < 0.35) return current;
  }
  return best;
}

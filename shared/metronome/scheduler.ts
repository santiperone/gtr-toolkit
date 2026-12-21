import { clickFor, type ClickLevel, type MetronomeSettings } from './pattern';

export interface ScheduledClick {
  /** Audio-clock time in seconds. */
  time: number;
  beat: number;
  sub: number;
  bar: number;
  /** null = silent step (muted beat or bar); still useful for visuals. */
  level: ClickLevel | null;
}

/**
 * Platform-free metronome timing. The caller polls `advance()` from any timer and
 * hands the returned clicks to its audio clock; timer jitter never reaches the audio.
 *
 * Step times are computed as anchor + n × interval (not accumulated), so there is
 * no floating-point drift. The anchor moves only when the step interval changes.
 */
export class MetronomeScheduler {
  private anchor = 0;
  private stepsSinceAnchor = 0;
  private interval = 0;
  private beat = 0;
  private sub = 0;
  private bar = 0;

  constructor(private settings: () => MetronomeSettings) {}

  start(now: number, leadIn = 0.06) {
    this.beat = this.sub = this.bar = 0;
    this.anchor = now + leadIn;
    this.stepsSinceAnchor = 0;
    this.interval = this.stepInterval();
  }

  /** Restart from beat 1 at the next step (e.g. after a meter change). */
  restartBar() {
    this.beat = this.sub = 0;
  }

  /**
   * Make `click` the next step again (its time and position in the bar). Used to
   * cancel clicks that were scheduled far ahead, e.g. while the screen was locked.
   */
  rewindTo(click: ScheduledClick) {
    this.anchor = click.time;
    this.stepsSinceAnchor = 0;
    this.interval = this.stepInterval();
    this.beat = click.beat;
    this.sub = click.sub;
    this.bar = click.bar;
  }

  /** All steps with time < now + lookahead that haven't been returned yet. */
  advance(now: number, lookahead: number): ScheduledClick[] {
    const s = this.settings();
    const interval = this.stepInterval();
    if (interval !== this.interval) {
      // Tempo/subdivision changed: re-anchor at the next pending step.
      this.anchor = this.nextTime();
      this.stepsSinceAnchor = 0;
      this.interval = interval;
    }
    // Far behind (app was suspended): resync rather than firing a burst of clicks.
    if (this.nextTime() < now - 0.2) {
      this.anchor = now + 0.05;
      this.stepsSinceAnchor = 0;
    }

    const out: ScheduledClick[] = [];
    while (this.nextTime() < now + lookahead) {
      if (this.beat >= s.beats) {
        this.beat = 0;
        this.sub = 0;
      }
      if (this.sub >= s.subdivision) this.sub = 0;
      out.push({ time: this.nextTime(), beat: this.beat, sub: this.sub, bar: this.bar, level: clickFor(s, this.beat, this.sub, this.bar) });

      this.stepsSinceAnchor++;
      this.sub++;
      if (this.sub >= s.subdivision) {
        this.sub = 0;
        this.beat++;
        if (this.beat >= s.beats) {
          this.beat = 0;
          this.bar++;
        }
      }
    }
    return out;
  }

  private nextTime() {
    return this.anchor + this.stepsSinceAnchor * this.interval;
  }

  private stepInterval() {
    const s = this.settings();
    return 60 / s.bpm / s.subdivision;
  }
}

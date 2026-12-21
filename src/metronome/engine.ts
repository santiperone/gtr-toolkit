import type { MetronomeSettings } from '../../shared/metronome/pattern';
import { MetronomeScheduler, type ScheduledClick } from '../../shared/metronome/scheduler';
import { renderSounds, type SoundBank } from '../../shared/metronome/sounds';
import { getAudioContext } from '../audio';

export type BeatEvent = ScheduledClick;

const LOOKAHEAD = 0.15;

/** Browser driver for the shared scheduler: a worker timer feeds the audio clock. */
export class MetronomeEngine {
  running = false;
  onBeat?: (e: BeatEvent) => void;

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers: SoundBank<AudioBuffer> | null = null;
  private loading: Promise<void> | null = null;
  private worker = new Worker(new URL('./ticker.worker.ts', import.meta.url), { type: 'module' });
  private scheduler: MetronomeScheduler;
  private queue: BeatEvent[] = [];
  private raf = 0;

  constructor(private settings: () => MetronomeSettings) {
    this.scheduler = new MetronomeScheduler(settings);
    this.worker.onmessage = () => this.schedule();
  }

  /** Must be called from a user gesture (after unlockAudio). */
  async start() {
    if (this.running) return;
    this.ctx = getAudioContext();
    if (!this.master) {
      this.master = this.ctx.createGain();
      // Brick-wall-ish limiter: fast overlapping clicks (16ths at high BPM) can't clip.
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -2;
      limiter.knee.value = 0;
      limiter.ratio.value = 20;
      limiter.attack.value = 0.001;
      limiter.release.value = 0.05;
      this.master.connect(limiter).connect(this.ctx.destination);
    }
    this.running = true;
    this.loading ??= renderSounds<AudioBuffer>(this.ctx.sampleRate, (ch, len, sr) => new OfflineAudioContext(ch, len, sr)).then(
      (b) => void (this.buffers = b),
    );
    await this.loading;
    if (!this.running) return;
    this.queue = [];
    this.scheduler.start(this.ctx.currentTime);
    this.schedule();
    this.worker.postMessage('start');
    this.raf = requestAnimationFrame(this.drawLoop);
  }

  stop() {
    this.running = false;
    this.worker.postMessage('stop');
    cancelAnimationFrame(this.raf);
    this.queue = [];
  }

  /** Restart the bar from beat 1 (e.g. after changing the meter). */
  restartBar() {
    if (this.running) this.scheduler.restartBar();
  }

  private schedule = () => {
    if (!this.running || !this.ctx || !this.buffers || !this.master) return;
    const s = this.settings();
    this.master.gain.setTargetAtTime(s.volume, this.ctx.currentTime, 0.02);
    for (const click of this.scheduler.advance(this.ctx.currentTime, LOOKAHEAD)) {
      if (click.level) {
        const set = this.buffers.get(s.sound) ?? this.buffers.values().next().value!;
        const src = this.ctx.createBufferSource();
        src.buffer = set[click.level];
        src.connect(this.master);
        src.start(click.time);
      }
      this.queue.push(click);
    }
  };

  private drawLoop = () => {
    if (!this.running || !this.ctx) return;
    // outputLatency aligns the visuals with what you actually hear (notably on Bluetooth).
    const now = this.ctx.currentTime - (this.ctx.outputLatency || 0);
    let last: BeatEvent | undefined;
    while (this.queue.length && this.queue[0].time <= now) last = this.queue.shift();
    if (last) this.onBeat?.(last);
    this.raf = requestAnimationFrame(this.drawLoop);
  };
}

import { getAudioContext } from '../audio';
import { clickFor, type ClickLevel, type MetronomeSettings } from './pattern';
import { renderSounds } from './sounds';

export interface BeatEvent {
  time: number;
  beat: number;
  sub: number;
  bar: number;
  level: ClickLevel | null;
}

const LOOKAHEAD = 0.15;

/** Lookahead scheduler: a worker timer queues clicks slightly ahead on the audio clock. */
export class MetronomeEngine {
  running = false;
  onBeat?: (e: BeatEvent) => void;

  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private buffers: Awaited<ReturnType<typeof renderSounds>> | null = null;
  private loading: Promise<void> | null = null;
  private worker = new Worker(new URL('./ticker.worker.ts', import.meta.url), { type: 'module' });
  private queue: BeatEvent[] = [];
  private raf = 0;

  private nextTime = 0;
  private beat = 0;
  private sub = 0;
  private bar = 0;

  constructor(private settings: () => MetronomeSettings) {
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
    this.loading ??= renderSounds(this.ctx.sampleRate).then((b) => void (this.buffers = b));
    await this.loading;
    if (!this.running) return;
    this.beat = this.sub = this.bar = 0;
    this.queue = [];
    this.nextTime = this.ctx.currentTime + 0.06;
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
    if (!this.running || !this.ctx) return;
    this.beat = this.sub = 0;
  }

  private schedule = () => {
    if (!this.running || !this.ctx || !this.buffers || !this.master) return;
    const s = this.settings();
    this.master.gain.setTargetAtTime(s.volume, this.ctx.currentTime, 0.02);

    // If we fell far behind (tab suspended), resync instead of machine-gunning clicks.
    if (this.nextTime < this.ctx.currentTime - 0.2) this.nextTime = this.ctx.currentTime + 0.05;

    while (this.nextTime < this.ctx.currentTime + LOOKAHEAD) {
      if (this.beat >= s.beats) {
        this.beat = 0;
        this.sub = 0;
      }
      const level = clickFor(s, this.beat, this.sub, this.bar);
      if (level) {
        const set = this.buffers.get(s.sound) ?? this.buffers.values().next().value!;
        const src = this.ctx.createBufferSource();
        src.buffer = set[level];
        src.connect(this.master);
        src.start(this.nextTime);
      }
      this.queue.push({ time: this.nextTime, beat: this.beat, sub: this.sub, bar: this.bar, level });

      this.nextTime += 60 / s.bpm / s.subdivision;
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

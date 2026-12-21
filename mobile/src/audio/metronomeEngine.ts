import type { MetronomeSettings } from '@shared/metronome/pattern';
import { MetronomeScheduler, type ScheduledClick } from '@shared/metronome/scheduler';
import { renderSounds, type SoundBank } from '@shared/metronome/sounds';
import { AppState, type NativeEventSubscription } from 'react-native';
import { type AudioBuffer, type AudioBufferSourceNode, type GainNode, OfflineAudioContext } from 'react-native-audio-api';
import { activateAudioSession, audioContext } from './session';

const LOOKAHEAD = 0.3;
/** While backgrounded, queue this far ahead in case JS timers are throttled. */
const BACKGROUND_LOOKAHEAD = 60;
const TICK_MS = 50;

interface Queued {
  click: ScheduledClick;
  src: AudioBufferSourceNode | null;
}

export interface MetronomeSnapshot {
  running: boolean;
  /** Last click that reached the speaker (null when stopped). */
  beat: ScheduledClick | null;
}

/** Native driver for the shared scheduler; sounds render through react-native-audio-api. */
export class MetronomeEngine {
  running = false;
  private snap: MetronomeSnapshot = { running: false, beat: null };
  private listeners = new Set<() => void>();

  private scheduler: MetronomeScheduler;
  private buffers: SoundBank<AudioBuffer> | null = null;
  private master: GainNode | null = null;
  private queue: Queued[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private raf = 0;
  private lastShown: ScheduledClick | null = null;
  private appState: NativeEventSubscription | null = null;
  private background = false;

  constructor(private settings: () => MetronomeSettings) {
    this.scheduler = new MetronomeScheduler(settings);
  }

  getSnapshot = () => this.snap;

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };

  private publish(snap: MetronomeSnapshot) {
    this.snap = snap;
    this.listeners.forEach((l) => l());
  }

  async start() {
    if (this.running) return;
    this.running = true;
    this.publish({ running: true, beat: null });
    const ctx = await activateAudioSession('metronome');
    if (!this.master) {
      this.master = ctx.createGain();
      this.master.connect(limiter(ctx)).connect(ctx.destination);
    }
    this.buffers ??= await renderSounds<AudioBuffer>(ctx.sampleRate, (ch, len, sr) => new OfflineAudioContext(ch, len, sr));
    if (!this.running) return;

    this.queue = [];
    this.lastShown = null;
    this.scheduler.start(ctx.currentTime);
    this.tick();
    this.timer = setInterval(this.tick, TICK_MS);
    this.raf = requestAnimationFrame(this.draw);
    this.appState = AppState.addEventListener('change', (s) => {
      this.background = s !== 'active';
      if (!this.background) this.trimAhead();
      this.tick();
    });
  }

  stop() {
    this.running = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    cancelAnimationFrame(this.raf);
    this.appState?.remove();
    this.appState = null;
    const now = audioContext().currentTime;
    for (const q of this.queue) if (q.click.time > now) stopSource(q.src);
    this.queue = [];
    this.publish({ running: false, beat: null });
  }

  /** A setting changed that affects already-queued clicks (tempo, accents, sound…). */
  settingsChanged() {
    if (!this.running) return;
    this.trimAhead();
    this.tick();
  }

  restartBar() {
    if (!this.running) return;
    this.trimAhead();
    this.scheduler.restartBar();
    this.tick();
  }

  private tick = () => {
    if (!this.running || !this.buffers || !this.master) return;
    const ctx = audioContext();
    const s = this.settings();
    this.master.gain.setTargetAtTime(s.volume, ctx.currentTime, 0.02);
    const ahead = this.background ? BACKGROUND_LOOKAHEAD : LOOKAHEAD;
    for (const click of this.scheduler.advance(ctx.currentTime, ahead)) {
      let src: AudioBufferSourceNode | null = null;
      if (click.level) {
        const set = this.buffers.get(s.sound) ?? this.buffers.values().next().value!;
        src = ctx.createBufferSource();
        src.buffer = set[click.level];
        src.connect(this.master);
        src.start(click.time);
      }
      this.queue.push({ click, src });
    }
  };

  /** Cancel clicks queued beyond the normal lookahead and resume the scheduler from there. */
  private trimAhead() {
    const horizon = audioContext().currentTime + 0.05;
    const idx = this.queue.findIndex((q) => q.click.time > horizon);
    if (idx < 0) return;
    const cancelled = this.queue.splice(idx);
    cancelled.forEach((q) => stopSource(q.src));
    this.scheduler.rewindTo(cancelled[0].click);
  }

  private draw = () => {
    if (!this.running) return;
    const ctx = audioContext();
    const now = ctx.currentTime - (ctx.outputLatency || 0);
    let shown: ScheduledClick | null = null;
    while (this.queue.length && this.queue[0].click.time <= now) shown = this.queue.shift()!.click;
    if (shown && shown !== this.lastShown) {
      this.lastShown = shown;
      this.publish({ running: true, beat: shown });
    }
    this.raf = requestAnimationFrame(this.draw);
  };
}

function stopSource(src: AudioBufferSourceNode | null) {
  if (!src) return;
  try {
    src.stop(0);
    src.disconnect();
  } catch {
    /* not started yet or already finished */
  }
}

/** Soft-knee limiter: transparent below 0.8, smoothly approaching ~0.95 above. */
function limiter(ctx: ReturnType<typeof audioContext>) {
  const shaper = ctx.createWaveShaper();
  const n = 2049;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.8 ? a : 0.8 + 0.2 * Math.tanh((a - 0.8) / 0.2));
  }
  shaper.curve = curve;
  return shaper;
}

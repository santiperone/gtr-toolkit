import { midiToFreq } from '@shared/tuner/notes';
import { detectionRange, STATE_COLORS, TunerReader, type Reading } from '@shared/tuner/reading';
import * as Haptics from 'expo-haptics';
import { MicPitch, type MicStatus } from '../audio/micPitch';
import { playReference, stopReference } from '../audio/reference';
import { keepAwake } from '../keepAwake';

export interface TrailPoint {
  x: number;
  color: string;
}

export type TunerStatus = 'idle' | 'starting' | 'listening' | MicStatus;

export interface TunerSnapshot {
  status: TunerStatus;
  reading: Reading | null;
  /** Newest first. */
  trail: readonly (TrailPoint | null)[];
  tuned: ReadonlySet<number>;
  /** Manually chosen string (manual mode). */
  selected: number | null;
  /** Increments on every analysed chunk so the trail keeps scrolling while silent. */
  frame: number;
}

export interface TunerSetup {
  key: string;
  strings: number[];
  names: string[];
  auto: boolean;
  a4: number;
}

const TRAIL_LENGTH = 70;

/** Owns the mic and the reading logic; React subscribes to immutable snapshots. */
class TunerController {
  private mic = new MicPitch();
  private reader = new TunerReader({ strings: [], names: [], auto: true, selected: null, a4: 440 });
  private setupKey = '';
  private listeners = new Set<() => void>();
  private snap: TunerSnapshot = { status: 'idle', reading: null, trail: [], tuned: new Set(), selected: null, frame: 0 };

  constructor() {
    this.mic.onPitch = (midi, now) => {
      const reading = this.reader.read(midi, now);
      if (reading?.justTuned) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      const point = reading ? { x: reading.x, color: STATE_COLORS[reading.state] } : null;
      this.update({
        reading,
        trail: [point, ...this.snap.trail].slice(0, TRAIL_LENGTH),
        tuned: new Set(this.reader.tuned),
        frame: this.snap.frame + 1,
      });
    };
  }

  getSnapshot = () => this.snap;

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };

  /** Apply instrument/tuning/settings. A new instrument or tuning forgets tuned strings. */
  configure(setup: TunerSetup) {
    const changedInstrument = setup.key !== this.setupKey;
    this.setupKey = setup.key;
    const selected = changedInstrument || setup.auto ? null : this.snap.selected;
    this.reader.config = { strings: setup.strings, names: setup.names, auto: setup.auto, selected, a4: setup.a4 };
    Object.assign(this.mic.analyzer, { ...detectionRange(setup.strings, setup.a4), a4: setup.a4 });
    if (changedInstrument) {
      this.reader.reset();
      this.update({ reading: null, trail: [], tuned: new Set(), selected: null });
    } else if (selected !== this.snap.selected) {
      this.update({ selected });
    }
  }

  async start() {
    if (this.mic.isRunning || this.snap.status === 'starting') return;
    this.update({ status: 'starting' });
    const result = await this.mic.start();
    this.update({ status: result === 'ok' ? 'listening' : result });
    if (result === 'ok') keepAwake('tuner', true);
  }

  async stop() {
    await this.mic.stop();
    stopReference();
    keepAwake('tuner', false);
    const status = this.snap.status === 'denied' || this.snap.status === 'error' ? this.snap.status : 'idle';
    this.update({ status, reading: null, trail: [] });
  }

  /** Manual mode: lock onto a string and play its reference tone. */
  selectString(index: number) {
    this.reader.config = { ...this.reader.config, selected: index, auto: false };
    this.update({ selected: index });
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const { strings, a4 } = this.reader.config;
    if (this.snap.status === 'listening') playReference(midiToFreq(strings[index], a4));
  }

  idleHint() {
    return this.reader.idleHint(this.snap.status === 'listening');
  }

  private update(patch: Partial<TunerSnapshot>) {
    this.snap = { ...this.snap, ...patch };
    this.listeners.forEach((l) => l());
  }
}

export const tuner = new TunerController();

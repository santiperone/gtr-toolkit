import { PitchAnalyzer } from '@shared/tuner/analyzer';
import { AudioManager, AudioRecorder } from 'react-native-audio-api';
import { activateAudioSession } from './session';

/** 24 kHz covers every instrument we tune and keeps detection cheap on Hermes. */
const SAMPLE_RATE = 24000;
/** ~50 ms per callback → ~20 analyses per second. */
const CHUNK = 1200;
const WINDOW = 2048;

export type MicStatus = 'ok' | 'denied' | 'error';

/**
 * Native microphone → rolling window → shared PitchAnalyzer.
 * Emits the smoothed pitch (fractional MIDI) or null on every chunk.
 */
export class MicPitch {
  readonly analyzer = new PitchAnalyzer(60, 1400);
  onPitch?: (midi: number | null, nowMs: number) => void;

  private recorder: AudioRecorder | null = null;
  private window = new Float32Array(WINDOW);
  private running = false;

  get isRunning() {
    return this.running;
  }

  async start(): Promise<MicStatus> {
    if (this.running) return 'ok';
    const permission = await AudioManager.requestRecordingPermissions();
    if (permission !== 'Granted') return 'denied';
    try {
      await activateAudioSession('tuner');
      this.recorder ??= new AudioRecorder();
      this.recorder.onAudioReady({ sampleRate: SAMPLE_RATE, bufferLength: CHUNK, channelCount: 1 }, ({ buffer }) => this.onChunk(buffer.getChannelData(0), buffer.sampleRate));
      const result = await this.recorder.start();
      if (result.status === 'error') {
        console.warn('[mic]', result.message);
        return 'error';
      }
      this.running = true;
      return 'ok';
    } catch (e) {
      console.warn('[mic]', e);
      return 'error';
    }
  }

  async stop() {
    if (!this.running || !this.recorder) return;
    this.running = false;
    this.recorder.clearOnAudioReady();
    await this.recorder.stop();
    this.window.fill(0);
    this.analyzer.reset();
  }

  private onChunk(samples: Float32Array, sampleRate: number) {
    if (!this.running) return;
    const w = this.window;
    if (samples.length >= w.length) {
      w.set(samples.subarray(samples.length - w.length));
    } else {
      w.copyWithin(0, samples.length);
      w.set(samples, w.length - samples.length);
    }
    const now = performance.now();
    this.onPitch?.(this.analyzer.process(w, sampleRate, now), now);
  }
}

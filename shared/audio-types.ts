/**
 * The subset of the Web Audio API that the shared code uses. Both the browser's
 * implementation and react-native-audio-api satisfy it, so sound design and
 * scheduling live in one place.
 */
export interface SynthParam {
  value: number;
  setValueAtTime(value: number, time: number): unknown;
  exponentialRampToValueAtTime(value: number, time: number): unknown;
}

export interface SynthNode {
  connect(dest: any): any;
}

export interface SynthBuffer {
  readonly length: number;
  readonly sampleRate: number;
  getChannelData(channel: number): Float32Array;
  copyToChannel(source: Float32Array, channel: number): void;
}

export interface SynthContext {
  readonly sampleRate: number;
  readonly destination: any;
  createGain(): SynthNode & { gain: SynthParam };
  createOscillator(): SynthNode & {
    type: any;
    frequency: SynthParam;
    start(when?: number): void;
    stop(when?: number): void;
  };
  createBiquadFilter(): SynthNode & { type: any; frequency: SynthParam; Q: SynthParam };
  createBuffer(channels: number, length: number, sampleRate: number): SynthBuffer;
  createBufferSource(): SynthNode & { buffer: any; start(when?: number): void };
}

export interface OfflineSynthContext extends SynthContext {
  startRendering(): Promise<SynthBuffer>;
}

export type CreateOfflineContext = (channels: number, length: number, sampleRate: number) => OfflineSynthContext;

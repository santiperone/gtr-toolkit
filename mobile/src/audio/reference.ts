import { pluckSamples } from '@shared/tuner/pluck';
import type { AudioBufferSourceNode, GainNode } from 'react-native-audio-api';
import { audioContext } from './session';

let current: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

/** Plays a plucked-string reference tone (the session must already be active). */
export function playReference(freq: number) {
  const ctx = audioContext();
  const { samples, playbackRate } = pluckSamples(freq, ctx.sampleRate);
  const buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buf.copyToChannel(samples, 0);

  stopReference();
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = playbackRate;
  const gain = ctx.createGain();
  gain.gain.value = 0.8;
  src.connect(gain);
  gain.connect(ctx.destination);
  src.start();
  current = { src, gain };
}

export function stopReference() {
  if (!current) return;
  const { src, gain } = current;
  const t = audioContext().currentTime;
  gain.gain.setTargetAtTime(0, t, 0.03);
  try {
    src.stop(t + 0.2);
  } catch {
    /* already stopped */
  }
  current = null;
}

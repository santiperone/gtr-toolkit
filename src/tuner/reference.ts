import { pluckSamples } from '../../shared/tuner/pluck';
import { getAudioContext } from '../audio';

let current: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

/** Plays a plucked-string reference tone. */
export function playReference(freq: number) {
  const ctx = getAudioContext();
  const { samples, playbackRate } = pluckSamples(freq, ctx.sampleRate);
  const buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buf.copyToChannel(samples, 0);

  stopReference();
  const src = ctx.createBufferSource();
  src.buffer = buf;
  src.playbackRate.value = playbackRate;
  const gain = ctx.createGain();
  gain.gain.value = 0.55;
  src.connect(gain).connect(ctx.destination);
  src.start();
  current = { src, gain };
  src.onended = () => {
    if (current?.src === src) current = null;
  };
}

export function stopReference() {
  if (!current) return;
  const { src, gain } = current;
  const t = getAudioContext().currentTime;
  gain.gain.setTargetAtTime(0, t, 0.03);
  src.stop(t + 0.2);
  current = null;
}

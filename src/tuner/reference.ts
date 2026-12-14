import { getAudioContext } from '../audio';

let current: { src: AudioBufferSourceNode; gain: GainNode } | null = null;

/** Plays a plucked-string reference tone using Karplus–Strong synthesis. */
export function playReference(freq: number) {
  const ctx = getAudioContext();
  const sr = ctx.sampleRate;
  const seconds = 2.6;
  const N = Math.max(2, Math.floor(sr / freq));
  const buf = ctx.createBuffer(1, Math.floor(sr * seconds), sr);
  const out = buf.getChannelData(0);

  // Low-passed noise burst as the "pluck".
  let prev = 0;
  for (let i = 0; i < N; i++) {
    prev = prev * 0.5 + (Math.random() * 2 - 1) * 0.5;
    out[i] = prev;
  }
  const loss = Math.pow(0.001, 1 / (3.5 * freq));
  for (let i = N; i < out.length; i++) {
    out[i] = loss * 0.5 * (out[i - N] + out[Math.max(0, i - N - 1)]);
  }
  let peak = 0;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
  const fadeStart = Math.floor(out.length * 0.8);
  for (let i = 0; i < out.length; i++) {
    out[i] /= peak || 1;
    if (i > fadeStart) out[i] *= 1 - (i - fadeStart) / (out.length - fadeStart);
  }

  stopReference();
  const src = ctx.createBufferSource();
  src.buffer = buf;
  // The two-tap average adds half a sample of delay; correct the integer delay line's pitch.
  src.playbackRate.value = freq / (sr / (N + 0.5));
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

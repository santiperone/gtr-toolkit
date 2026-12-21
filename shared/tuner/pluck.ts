/**
 * Karplus–Strong plucked string, normalized and faded out.
 * Returns the samples plus the playback rate that corrects the integer delay line's pitch.
 */
export function pluckSamples(freq: number, sampleRate: number, seconds = 2.6): { samples: Float32Array<ArrayBuffer>; playbackRate: number } {
  const N = Math.max(2, Math.floor(sampleRate / freq));
  const out = new Float32Array(Math.floor(sampleRate * seconds));

  // Low-passed noise burst as the "pluck".
  let prev = 0;
  for (let i = 0; i < N; i++) {
    prev = prev * 0.5 + (Math.random() * 2 - 1) * 0.5;
    out[i] = prev;
  }
  const loss = Math.pow(0.001, 1 / (3.5 * freq));
  for (let i = N; i < out.length; i++) out[i] = loss * 0.5 * (out[i - N] + out[Math.max(0, i - N - 1)]);

  let peak = 0;
  for (let i = 0; i < out.length; i++) peak = Math.max(peak, Math.abs(out[i]));
  const fadeStart = Math.floor(out.length * 0.8);
  for (let i = 0; i < out.length; i++) {
    out[i] /= peak || 1;
    if (i > fadeStart) out[i] *= 1 - (i - fadeStart) / (out.length - fadeStart);
  }
  // The two-tap average adds half a sample of delay.
  return { samples: out, playbackRate: freq / (sampleRate / (N + 0.5)) };
}

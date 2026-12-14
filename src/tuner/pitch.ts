export interface PitchResult {
  freq: number;
  /** 0..1, how periodic the signal is. */
  clarity: number;
  rms: number;
}

export interface PitchOptions {
  minFreq: number;
  maxFreq: number;
  threshold?: number;
  minRms?: number;
}

/**
 * YIN pitch detector (de Cheveigné & Kawahara, 2002).
 * Scratch buffers are reused between calls to avoid GC churn on mobile.
 */
export class PitchDetector {
  private diff = new Float32Array(0);

  detect(buf: Float32Array, sampleRate: number, opts: PitchOptions): PitchResult | null {
    const threshold = opts.threshold ?? 0.15;
    const minRms = opts.minRms ?? 0.008;

    let sum = 0;
    for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
    const rms = Math.sqrt(sum / buf.length);
    if (rms < minRms) return null;

    const tauMin = Math.max(2, Math.floor(sampleRate / opts.maxFreq));
    const tauMax = Math.min(Math.floor(buf.length / 2), Math.ceil(sampleRate / opts.minFreq));
    const win = buf.length - tauMax;
    if (tauMax <= tauMin || win <= 0) return null;

    if (this.diff.length < tauMax + 1) this.diff = new Float32Array(tauMax + 1);
    const d = this.diff;

    // Difference function.
    d[0] = 1;
    for (let tau = 1; tau <= tauMax; tau++) {
      let s = 0;
      for (let j = 0; j < win; j++) {
        const delta = buf[j] - buf[j + tau];
        s += delta * delta;
      }
      d[tau] = s;
    }

    // Cumulative mean normalized difference.
    let running = 0;
    for (let tau = 1; tau <= tauMax; tau++) {
      running += d[tau];
      d[tau] = running === 0 ? 1 : (d[tau] * tau) / running;
    }

    // Absolute threshold: first dip below threshold, then walk to its local minimum.
    let tau = -1;
    for (let t = tauMin; t <= tauMax; t++) {
      if (d[t] < threshold) {
        while (t + 1 <= tauMax && d[t + 1] < d[t]) t++;
        tau = t;
        break;
      }
    }
    if (tau === -1) return null;

    // Parabolic interpolation for sub-sample accuracy.
    let better = tau;
    if (tau > 1 && tau < tauMax) {
      const a = d[tau - 1];
      const b = d[tau];
      const c = d[tau + 1];
      const denom = a + c - 2 * b;
      if (denom !== 0) better = tau + (a - c) / (2 * denom);
    }

    const freq = sampleRate / better;
    if (freq < opts.minFreq || freq > opts.maxFreq) return null;
    return { freq, clarity: 1 - d[tau], rms };
  }
}

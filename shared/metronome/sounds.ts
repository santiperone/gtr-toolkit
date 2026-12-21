import type { CreateOfflineContext, SynthBuffer, SynthContext, SynthNode } from '../audio-types';
import type { ClickLevel } from './pattern';

export interface SoundDef {
  id: string;
  name: string;
  render: (ctx: SynthContext, level: ClickLevel) => void;
}

const LEVEL_GAIN: Record<ClickLevel, number> = { accent: 1, normal: 0.8, sub: 0.45 };
/** Every sound is scaled so its accent peaks here (~ -1 dBFS); the master limiter catches overlaps. */
const TARGET_PEAK = 0.9;

function env(ctx: SynthContext, peak: number, attack: number, decay: number, t = 0) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  return g;
}

function noiseBuffer(ctx: SynthContext, seconds: number): SynthBuffer {
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = new Float32Array(buf.length);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  buf.copyToChannel(data, 0);
  return buf;
}

function tone(ctx: SynthContext, type: 'sine' | 'triangle', freq: number, peak: number, decay: number, out: SynthNode, endFreq?: number) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, 0);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, decay);
  const g = env(ctx, peak, 0.002, decay);
  o.connect(g).connect(out);
  o.start(0);
  o.stop(decay + 0.05);
}

function noise(ctx: SynthContext, filter: 'bandpass' | 'highpass', freq: number, q: number, peak: number, decay: number, out: SynthNode) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, decay + 0.05);
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = env(ctx, peak, 0.001, decay);
  src.connect(f).connect(g).connect(out);
  src.start(0);
}

/** Gentle low-passed output so nothing is piercing. */
function soften(ctx: SynthContext, cutoff = 5000): SynthNode {
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = cutoff;
  lp.Q.value = 0.5;
  lp.connect(ctx.destination);
  return lp;
}

export const SOUNDS: SoundDef[] = [
  {
    id: 'soft',
    name: 'Soft',
    render(ctx, level) {
      const out = soften(ctx, 3500);
      const f = level === 'accent' ? 1046.5 : 784;
      const k = LEVEL_GAIN[level];
      tone(ctx, 'sine', f, 0.55 * k, 0.09, out);
      tone(ctx, 'sine', f * 2, 0.08 * k, 0.04, out);
    },
  },
  {
    id: 'wood',
    name: 'Wood',
    render(ctx, level) {
      const out = soften(ctx, 4500);
      const k = LEVEL_GAIN[level];
      const f = level === 'accent' ? 1250 : 900;
      tone(ctx, 'sine', f, 0.6 * k, 0.05, out, f * 0.92);
      tone(ctx, 'triangle', f * 1.5, 0.12 * k, 0.025, out);
      noise(ctx, 'bandpass', f * 1.6, 6, 0.25 * k, 0.012, out);
    },
  },
  {
    id: 'tick',
    name: 'Tick',
    render(ctx, level) {
      const out = soften(ctx, 6000);
      const k = LEVEL_GAIN[level];
      noise(ctx, 'bandpass', level === 'accent' ? 3200 : 2400, 3, 1.6 * k, 0.025, out);
      tone(ctx, 'sine', level === 'accent' ? 1800 : 1400, 0.35 * k, 0.03, out);
    },
  },
  {
    id: 'drum',
    name: 'Drums',
    render(ctx, level) {
      const out = soften(ctx, 9000);
      if (level === 'accent') {
        tone(ctx, 'sine', 130, 0.75, 0.28, out, 45);
        noise(ctx, 'highpass', 7000, 0.7, 0.08, 0.03, out);
      } else if (level === 'normal') {
        tone(ctx, 'triangle', 190, 0.5, 0.09, out, 150);
        noise(ctx, 'bandpass', 1800, 0.9, 0.75, 0.13, out);
      } else {
        noise(ctx, 'highpass', 8000, 0.7, 0.18, 0.035, out);
      }
    },
  },
];

function peakOf(buf: SynthBuffer): number {
  let p = 0;
  for (const v of buf.getChannelData(0)) p = Math.max(p, Math.abs(v));
  return p;
}

export type SoundBank<B extends SynthBuffer = SynthBuffer> = Map<string, Record<ClickLevel, B>>;

/** Pre-renders every sound at every level; `createOffline` makes the platform's OfflineAudioContext. */
export async function renderSounds<B extends SynthBuffer>(sampleRate: number, createOffline: CreateOfflineContext): Promise<SoundBank<B>> {
  const levels: ClickLevel[] = ['accent', 'normal', 'sub'];
  const out: SoundBank<B> = new Map();
  for (const s of SOUNDS) {
    const rec = {} as Record<ClickLevel, B>;
    for (const level of levels) {
      const off = createOffline(1, Math.ceil(sampleRate * 0.4), sampleRate);
      s.render(off, level);
      rec[level] = (await off.startRendering()) as B;
    }
    const scale = TARGET_PEAK / Math.max(peakOf(rec.accent), peakOf(rec.normal), 1e-6);
    for (const level of levels) {
      const d = Float32Array.from(rec[level].getChannelData(0));
      for (let i = 0; i < d.length; i++) d[i] *= scale;
      rec[level].copyToChannel(d, 0);
    }
    out.set(s.id, rec);
  }
  return out;
}

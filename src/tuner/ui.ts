import { setAudioSession, unlockAudio } from '../audio';
import { load, save } from '../storage';
import { holdWakeLock } from '../wakelock';
import { BUTTON_X, headstockSvg, HS_WIDTH, layoutHeadstock } from './headstock';
import { findInstrument, findTuning, INSTRUMENTS, isChromatic, tuningMidi, type Instrument, type Tuning } from './instruments';
import { freqToMidi, midiToFreq, noteName, noteOctave, prettyLabel } from './notes';
import { PitchDetector } from './pitch';
import { playReference, stopReference } from './reference';
import { pickString, PitchTracker } from './tracker';

interface TunerPrefs {
  instrument: string;
  tuning: string;
  auto: boolean;
  a4: number;
}

const IN_TUNE = 4;
const CLOSE = 15;
const TUNED_HOLD_MS = 600;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

export class TunerUI {
  private prefs = load<TunerPrefs>('tuner', { instrument: 'guitar6', tuning: 'standard', auto: true, a4: 440 });
  private inst!: Instrument;
  private tuning!: Tuning;
  private strings: number[] = [];

  private stream: MediaStream | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private buf = new Float32Array(4096);
  private detector = new PitchDetector();
  private tracker = new PitchTracker();
  private raf = 0;
  private frame = 0;
  private wanted = false;
  private starting = false;

  private selected: number | null = null;
  private tuned = new Set<number>();
  private inTuneSince = 0;
  private offSince = 0;
  private trail: ({ x: number; color: string } | null)[] = [];

  private el = {
    instName: $('inst-name'),
    tuningName: $('tuning-name'),
    auto: $<HTMLInputElement>('auto'),
    autoWrap: $('auto-wrap'),
    meter: $('meter'),
    trail: $<HTMLCanvasElement>('trail'),
    bubble: $('bubble'),
    bubbleNote: $('bubble-note'),
    cents: $('cents'),
    hint: $<HTMLButtonElement>('hint'),
    headstock: $('headstock'),
    chromatic: $('chromatic'),
    bigNote: $('big-note'),
    bigOctave: $('big-octave'),
    bigHz: $('big-hz'),
    sheet: $<HTMLDialogElement>('sheet'),
    instruments: $('instruments'),
    tunings: $('tunings'),
    a4: $('a4-val'),
  };

  constructor() {
    this.el.auto.checked = this.prefs.auto;
    this.el.auto.addEventListener('change', () => {
      this.prefs.auto = this.el.auto.checked;
      if (this.prefs.auto) this.selected = null;
      this.persist();
      this.renderSelection();
    });
    this.el.hint.addEventListener('click', () => {
      if (!this.stream) this.start();
    });
    $('instrument-btn').addEventListener('click', () => this.openSheet());
    $('sheet-close').addEventListener('click', () => this.el.sheet.close());
    this.el.sheet.addEventListener('click', (e) => {
      if (e.target === this.el.sheet) this.el.sheet.close();
    });
    $('a4-down').addEventListener('click', () => this.setA4(this.prefs.a4 - 1));
    $('a4-up').addEventListener('click', () => this.setA4(this.prefs.a4 + 1));

    new ResizeObserver(() => this.sizeCanvas()).observe(this.el.meter);
    this.applyInstrument();
    this.idle();
  }

  // ───────── lifecycle ─────────

  /** Call from a user gesture. */
  async start() {
    this.wanted = true;
    if (this.stream || this.starting) return;
    this.starting = true;
    const ctx = unlockAudio();
    setAudioSession('play-and-record');
    this.setHint('Listening…');
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
      });
      if (!this.wanted) {
        this.starting = false;
        return this.stop();
      }
      this.source = ctx.createMediaStreamSource(this.stream);
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 4096;
      this.buf = new Float32Array(this.analyser.fftSize);
      const sink = ctx.createGain();
      sink.gain.value = 0;
      this.source.connect(this.analyser).connect(sink).connect(ctx.destination);
      holdWakeLock('tuner', true);
      this.idle();
      this.raf = requestAnimationFrame(this.loop);
    } catch (err) {
      this.wanted = false;
      const denied = err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
      this.setHint(denied ? 'Microphone blocked — allow it in settings, then tap' : 'No microphone available');
      console.error(err);
    } finally {
      this.starting = false;
    }
  }

  /** Releases the mic. `keepWanted` lets activate() resume it later. */
  stop(keepWanted = false) {
    this.wanted = keepWanted && (this.wanted || !!this.stream);
    cancelAnimationFrame(this.raf);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.source?.disconnect();
    this.stream = null;
    this.source = null;
    this.analyser = null;
    this.tracker.reset();
    holdWakeLock('tuner', false);
    setAudioSession('playback');
    this.idle();
  }

  /** Screen became visible again. Inside a gesture this resumes seamlessly. */
  activate() {
    if (this.wanted && !this.stream) this.start();
  }

  deactivate() {
    stopReference();
    this.stop(true);
  }

  // ───────── instrument / settings ─────────

  private applyInstrument() {
    this.inst = findInstrument(this.prefs.instrument);
    this.tuning = findTuning(this.inst, this.prefs.tuning);
    this.strings = tuningMidi(this.tuning);
    this.selected = null;
    this.tuned.clear();
    this.tracker.reset();

    this.el.instName.textContent = this.inst.name;
    const chromatic = isChromatic(this.inst);
    this.el.tuningName.textContent = chromatic ? `A4 = ${this.prefs.a4} Hz` : `${this.tuning.name}${this.prefs.a4 !== 440 ? ` · A4 ${this.prefs.a4}` : ''}`;
    this.el.autoWrap.hidden = chromatic;
    this.el.headstock.hidden = chromatic;
    this.el.chromatic.hidden = !chromatic;
    if (!chromatic) this.renderHeadstock();
    this.idle();
  }

  private renderHeadstock() {
    const n = this.strings.length;
    const layout = layoutHeadstock(n);
    const host = this.el.headstock;
    host.style.setProperty('--hs-ratio', `${HS_WIDTH} / ${layout.height}`);
    // Height (in SVG units) that must stay visible: down to the last row of pegs.
    host.style.setProperty('--hs-need', String(Math.max(...layout.pegs.map((p) => p.y)) + 40));
    host.innerHTML = headstockSvg(n);
    for (const peg of layout.pegs) {
      const b = document.createElement('button');
      b.className = 'peg';
      b.dataset.string = String(peg.index);
      b.innerHTML = `<span>${prettyLabel(this.tuning.notes[peg.index])}</span><svg class="check" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
      const cx = peg.side === 'left' ? BUTTON_X : HS_WIDTH - BUTTON_X;
      b.style.left = `${(cx / HS_WIDTH) * 100}%`;
      b.style.top = `${(peg.y / layout.height) * 100}%`;
      b.addEventListener('click', () => this.onPeg(peg.index));
      host.appendChild(b);
    }
    this.renderSelection();
  }

  private onPeg(index: number) {
    unlockAudio();
    this.prefs.auto = false;
    this.el.auto.checked = false;
    this.persist();
    this.selected = index;
    this.renderSelection();
    playReference(midiToFreq(this.strings[index], this.prefs.a4));
    if (!this.stream) this.start();
  }

  private renderSelection(active: number | null = this.selected, state = '') {
    this.el.headstock.querySelectorAll<HTMLElement>('.peg').forEach((b) => {
      const i = Number(b.dataset.string);
      b.classList.toggle('active', i === active);
      b.classList.toggle('tuned', this.tuned.has(i));
      b.dataset.state = i === active ? state : '';
    });
    this.el.headstock.querySelectorAll<SVGPathElement>('.hs-string').forEach((s) => {
      const i = Number(s.dataset.string);
      s.classList.toggle('active', i === active);
      s.dataset.state = i === active ? state : '';
    });
  }

  private openSheet() {
    this.renderSheet();
    this.el.sheet.showModal();
  }

  private renderSheet() {
    this.el.instruments.innerHTML = '';
    for (const inst of INSTRUMENTS) {
      const c = document.createElement('button');
      c.className = 'chip' + (inst.id === this.inst.id ? ' on' : '');
      c.textContent = inst.name;
      c.addEventListener('click', () => {
        this.prefs.instrument = inst.id;
        this.prefs.tuning = inst.tunings[0].id;
        this.persist();
        this.applyInstrument();
        this.renderSheet();
      });
      this.el.instruments.appendChild(c);
    }
    this.el.instruments.querySelector('.on')?.scrollIntoView({ inline: 'center', block: 'nearest' });

    this.el.tunings.innerHTML = '';
    for (const t of this.inst.tunings) {
      const row = document.createElement('button');
      row.className = 'tuning' + (t.id === this.tuning.id ? ' on' : '');
      row.innerHTML = `<span>${t.name}</span><span class="notes">${t.notes.map(prettyLabel).join(' ')}</span>`;
      row.addEventListener('click', () => {
        this.prefs.tuning = t.id;
        this.persist();
        this.applyInstrument();
        this.renderSheet();
      });
      this.el.tunings.appendChild(row);
    }
    this.el.a4.textContent = `${this.prefs.a4} Hz`;
  }

  private setA4(v: number) {
    this.prefs.a4 = Math.min(466, Math.max(415, v));
    this.persist();
    this.el.a4.textContent = `${this.prefs.a4} Hz`;
    this.el.tuningName.textContent = isChromatic(this.inst) ? `A4 = ${this.prefs.a4} Hz` : `${this.tuning.name}${this.prefs.a4 !== 440 ? ` · A4 ${this.prefs.a4}` : ''}`;
  }

  private persist() {
    save('tuner', this.prefs);
  }

  // ───────── detection loop ─────────

  private range(): { minFreq: number; maxFreq: number } {
    if (isChromatic(this.inst) || !this.strings.length) return { minFreq: 28, maxFreq: 2000 };
    const lo = midiToFreq(Math.min(...this.strings), this.prefs.a4);
    const hi = midiToFreq(Math.max(...this.strings), this.prefs.a4);
    return { minFreq: Math.max(25, lo * 0.6), maxFreq: Math.min(2000, hi * 2.2) };
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop);
    if (!this.analyser) return;
    // Detect at ~30 fps; render every frame.
    if (this.frame++ % 2 === 0) {
      this.analyser.getFloatTimeDomainData(this.buf);
      const { minFreq, maxFreq } = this.range();
      const sr = this.analyser.context.sampleRate;
      const tauMax = Math.ceil(sr / minFreq);
      const len = Math.min(this.buf.length, tauMax + Math.max(tauMax, 1536));
      const r = this.detector.detect(this.buf.subarray(this.buf.length - len), sr, { minFreq, maxFreq });
      const midi = this.tracker.push(r ? freqToMidi(r.freq, this.prefs.a4) : null, now);
      this.update(midi, now);
    }
    this.drawTrail();
  };

  private update(midi: number | null, now: number) {
    if (midi === null) {
      this.idle();
      return;
    }
    const chromatic = isChromatic(this.inst);
    let target: number;
    let label: string;
    let stringIdx: number | null = null;
    if (chromatic) {
      target = Math.round(midi);
      label = noteName(target);
    } else {
      stringIdx = this.prefs.auto ? pickString(midi, this.strings, this.selected) : (this.selected ?? pickString(midi, this.strings, null));
      if (this.prefs.auto) this.selected = stringIdx;
      target = this.strings[stringIdx];
      label = prettyLabel(this.tuning.notes[stringIdx]);
    }

    const cents = (midi - target) * 100;
    const abs = Math.abs(cents);
    const state = abs <= IN_TUNE ? 'good' : abs <= CLOSE ? 'close' : 'off';
    const color = state === 'good' ? '#1fd38f' : state === 'close' ? '#f5c451' : '#ff6b5b';

    // Mark strings as tuned after holding steady.
    if (stringIdx !== null) {
      if (state === 'good') {
        this.offSince = 0;
        this.inTuneSince ||= now;
        if (now - this.inTuneSince > TUNED_HOLD_MS && !this.tuned.has(stringIdx)) {
          this.tuned.add(stringIdx);
          navigator.vibrate?.(25);
        }
      } else {
        this.inTuneSince = 0;
        if (abs > 10) {
          this.offSince ||= now;
          if (now - this.offSince > 400) this.tuned.delete(stringIdx);
        }
      }
      this.renderSelection(stringIdx, state);
    }

    const x = Math.max(-1, Math.min(1, cents / 50));
    this.el.bubble.style.setProperty('--x', String(x));
    this.el.bubble.dataset.state = state;
    this.el.bubbleNote.textContent = label;
    this.el.cents.style.setProperty('--x', String(x));
    this.el.cents.textContent = abs < 0.5 ? '0' : `${cents > 0 ? '+' : '−'}${Math.round(abs)}`;
    this.el.cents.classList.add('show');
    this.trail.unshift({ x, color });

    const hz = midiToFreq(midi, this.prefs.a4);
    if (chromatic) {
      this.el.bigNote.textContent = label;
      this.el.bigOctave.textContent = String(noteOctave(target));
      this.el.bigHz.textContent = `${hz.toFixed(1)} Hz`;
      this.el.chromatic.dataset.state = state;
    }

    const allTuned = !chromatic && this.tuned.size === this.strings.length;
    if (state === 'good') this.setHint(allTuned ? 'All strings in tune!' : 'In tune', 'good');
    else if (abs > 50) this.setHint(cents < 0 ? 'Way too low — tune up' : 'Way too high — tune down', state);
    else this.setHint(cents < 0 ? 'Tune up' : 'Tune down', state);
  }

  private idle() {
    this.el.bubble.dataset.state = 'idle';
    this.el.bubble.style.setProperty('--x', '0');
    this.el.bubbleNote.textContent = '';
    this.el.cents.classList.remove('show');
    this.inTuneSince = 0;
    this.offSince = 0;
    this.trail.unshift(null);
    this.renderSelection(this.prefs.auto ? null : this.selected);
    if (isChromatic(this.inst)) {
      this.el.bigNote.textContent = '–';
      this.el.bigOctave.textContent = '';
      this.el.bigHz.textContent = this.stream ? 'Play any note' : 'Chromatic';
      this.el.chromatic.dataset.state = 'idle';
    }
    if (this.starting) return;
    if (!this.stream) this.setHint('Tap to start tuning', 'cta');
    else if (this.tuned.size && this.tuned.size === this.strings.length) this.setHint('All strings in tune!', 'good');
    else this.setHint(isChromatic(this.inst) ? 'Play any note to start tuning' : 'Play any string to start tuning');
  }

  private setHint(text: string, state = '') {
    if (this.el.hint.textContent !== text) this.el.hint.textContent = text;
    this.el.hint.dataset.state = state;
  }

  // ───────── trail canvas ─────────

  private sizeCanvas() {
    const c = this.el.trail;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    c.width = Math.round(c.clientWidth * dpr);
    c.height = Math.round(c.clientHeight * dpr);
  }

  private drawTrail() {
    const c = this.el.trail;
    const g = c.getContext('2d');
    if (!g || !c.width) return;
    const dpr = c.width / c.clientWidth;
    const w = c.clientWidth;
    const h = c.clientHeight;
    const top = this.el.bubble.offsetTop + this.el.bubble.offsetHeight / 2;
    const step = 2.2;
    const maxPts = Math.ceil((h - top) / step) + 1;
    if (this.trail.length > maxPts) this.trail.length = maxPts;

    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.lineJoin = 'round';
    const half = w * 0.38;
    for (let i = 1; i < this.trail.length; i++) {
      const a = this.trail[i - 1];
      const b = this.trail[i];
      if (!a || !b) continue;
      g.globalAlpha = Math.max(0, 1 - i / maxPts) * 0.9;
      g.strokeStyle = b.color;
      g.beginPath();
      g.moveTo(w / 2 + a.x * half, top + (i - 1) * step);
      g.lineTo(w / 2 + b.x * half, top + i * step);
      g.stroke();
    }
    g.globalAlpha = 1;
  }
}

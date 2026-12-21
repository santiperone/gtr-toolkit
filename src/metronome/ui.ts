import { setAudioSession, unlockAudio } from '../audio';
import { load, save } from '../storage';
import { holdWakeLock } from '../wakelock';
import { MetronomeEngine, type BeatEvent } from './engine';
import {
  applyPreset,
  clampBpm,
  defaultAccents,
  defaultGrouping,
  groupingLabel,
  groupingsFor,
  MAX_BEATS,
  MAX_BPM,
  MIN_BPM,
  nextAccent,
  TapTempo,
  tempoName,
  type MetronomeSettings,
  type PracticePreset,
  type Subdivision,
} from '../../shared/metronome/pattern';
import { SOUNDS } from '../../shared/metronome/sounds';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const DEFAULTS: MetronomeSettings = {
  bpm: 100,
  beats: 4,
  noteValue: 4,
  grouping: null,
  accents: defaultAccents(4, null),
  subdivision: 1,
  sound: 'soft',
  volume: 0.8,
  gap: { enabled: false, play: 2, mute: 2 },
};

const SUBDIVISIONS: { v: Subdivision; sym: string; label: string }[] = [
  { v: 1, sym: '♩', label: 'Beat' },
  { v: 2, sym: '♫', label: '8ths' },
  { v: 3, sym: '♪³', label: 'Triplets' },
  { v: 4, sym: '♬', label: '16ths' },
];

const DIAL_R = 86;
const DIAL_C = 2 * Math.PI * DIAL_R;
const DEG_PER_BPM = 3;

export class MetronomeUI {
  private s: MetronomeSettings = load('metronome', DEFAULTS);
  private engine = new MetronomeEngine(() => this.s);
  private tapper = new TapTempo();
  private beatEls: HTMLElement[] = [];

  private el = {
    tempoName: $('tempo-name'),
    sig: $('sig-badge'),
    beats: $('beats'),
    dial: $('dial'),
    arc: $('dial-arc'),
    knob: $('dial-knob'),
    bpm: $('bpm'),
    pulse: $('pulse'),
    play: $<HTMLButtonElement>('play'),
    tap: $<HTMLButtonElement>('tap'),
    beatsVal: $('beats-val'),
    noteValues: $('note-values'),
    groupingRow: $('grouping-row'),
    groupings: $('groupings'),
    subdivisions: $('subdivisions'),
    presets: $('presets'),
    gapOn: $<HTMLInputElement>('gap-on'),
    gapSteppers: $('gap-steppers'),
    gapPlay: $('gap-play'),
    gapMute: $('gap-mute'),
    sounds: $('sounds'),
    volume: $<HTMLInputElement>('volume'),
  };

  constructor() {
    this.sanitize();
    this.engine.onBeat = (e) => this.onBeat(e);

    this.el.play.addEventListener('click', () => this.toggle());
    this.el.tap.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      const bpm = this.tapper.tap(performance.now());
      this.el.tap.classList.remove('hit');
      void this.el.tap.offsetWidth;
      this.el.tap.classList.add('hit');
      if (bpm) this.setBpm(bpm);
    });
    repeatButton($('bpm-down'), () => this.setBpm(this.s.bpm - 1));
    repeatButton($('bpm-up'), () => this.setBpm(this.s.bpm + 1));
    repeatButton($('beats-down'), () => this.setBeats(this.s.beats - 1));
    repeatButton($('beats-up'), () => this.setBeats(this.s.beats + 1));

    this.el.gapOn.addEventListener('change', () => {
      this.s.gap.enabled = this.el.gapOn.checked;
      this.commit();
    });
    this.el.gapSteppers.querySelectorAll<HTMLButtonElement>('button').forEach((b) =>
      b.addEventListener('click', () => {
        const key = b.dataset.gap as 'play' | 'mute';
        this.s.gap[key] = Math.min(16, Math.max(1, this.s.gap[key] + Number(b.dataset.d)));
        this.s.gap.enabled = true;
        this.commit();
      }),
    );
    this.el.volume.addEventListener('input', () => {
      this.s.volume = Number(this.el.volume.value);
      this.commit(false);
    });

    this.setupDial();
    document.addEventListener('keydown', (e) => {
      if (e.code !== 'Space' || !$('metronome').classList.contains('active')) return;
      e.preventDefault();
      this.toggle();
    });
    this.render();
  }

  deactivate() {
    if (this.engine.running) this.toggle();
  }

  private sanitize() {
    const s = this.s;
    s.bpm = clampBpm(s.bpm);
    s.beats = Math.min(MAX_BEATS, Math.max(1, s.beats));
    s.gap = { ...DEFAULTS.gap, ...s.gap };
    if (!Array.isArray(s.accents) || s.accents.length !== s.beats) s.accents = defaultAccents(s.beats, s.grouping);
    if (!SOUNDS.some((x) => x.id === s.sound)) s.sound = DEFAULTS.sound;
  }

  private toggle() {
    if (this.engine.running) {
      this.engine.stop();
      holdWakeLock('metronome', false);
      this.clearBeat();
    } else {
      unlockAudio();
      setAudioSession('playback');
      void this.engine.start();
      holdWakeLock('metronome', true);
    }
    this.el.play.classList.toggle('playing', this.engine.running);
    this.el.play.setAttribute('aria-label', this.engine.running ? 'Stop' : 'Start');
  }

  // ───────── setters ─────────

  private setBpm(bpm: number) {
    const v = clampBpm(bpm);
    if (v === this.s.bpm) return;
    this.s.bpm = v;
    this.commit(false);
    this.renderTempo();
  }

  private setBeats(beats: number) {
    const v = Math.min(MAX_BEATS, Math.max(1, beats));
    if (v === this.s.beats) return;
    this.s.beats = v;
    this.resetMeter();
  }

  private resetMeter() {
    this.s.grouping = defaultGrouping(this.s.beats, this.s.noteValue);
    this.s.accents = defaultAccents(this.s.beats, this.s.grouping);
    this.engine.restartBar();
    this.commit();
  }

  private commit(rerender = true) {
    save('metronome', this.s);
    if (rerender) this.render();
  }

  // ───────── rendering ─────────

  private render() {
    const s = this.s;
    this.renderTempo();
    this.renderBeats();
    this.el.sig.textContent = `${s.beats}/${s.noteValue}${s.grouping ? ` · ${groupingLabel(s.grouping)}` : ''}`;
    this.el.beatsVal.textContent = String(s.beats);

    chips(this.el.noteValues, [2, 4, 8, 16].map((v) => ({ label: String(v), on: v === s.noteValue, onClick: () => ((s.noteValue = v as 2 | 4 | 8 | 16), this.resetMeter()) })));

    const groupings = groupingsFor(s.beats);
    this.el.groupingRow.hidden = groupings.length === 0;
    chips(
      this.el.groupings,
      [null, ...groupings].map((g) => ({
        label: groupingLabel(g),
        on: groupingLabel(g) === groupingLabel(s.grouping),
        onClick: () => {
          s.grouping = g;
          s.accents = defaultAccents(s.beats, g);
          this.commit();
        },
      })),
    );

    chips(
      this.el.subdivisions,
      SUBDIVISIONS.map((d) => ({ label: `<span class="sym">${d.sym}</span><small>${d.label}</small>`, on: d.v === s.subdivision, onClick: () => ((s.subdivision = d.v), this.commit()) })),
      'tall',
    );

    const presets: { id: PracticePreset; label: string }[] = [
      { id: 'all', label: 'All' },
      { id: 'backbeat', label: s.beats === 4 ? '2 & 4' : 'Evens' },
      { id: 'one', label: 'Only 1' },
      { id: 'last', label: `Only ${s.beats}` },
    ];
    chips(
      this.el.presets,
      presets
        .filter((p) => s.beats > 1 || p.id === 'all')
        .map((p) => ({
          label: p.label,
          on: applyPreset(p.id, s.beats, s.grouping).join() === s.accents.join(),
          onClick: () => ((s.accents = applyPreset(p.id, s.beats, s.grouping)), this.commit()),
        })),
    );

    this.el.gapOn.checked = s.gap.enabled;
    this.el.gapSteppers.classList.toggle('disabled', !s.gap.enabled);
    this.el.gapPlay.textContent = String(s.gap.play);
    this.el.gapMute.textContent = String(s.gap.mute);

    chips(this.el.sounds, SOUNDS.map((x) => ({ label: x.name, on: x.id === s.sound, onClick: () => ((s.sound = x.id), this.commit()) })));
    this.el.volume.value = String(s.volume);
  }

  private renderTempo() {
    const { bpm } = this.s;
    this.el.bpm.textContent = String(bpm);
    this.el.tempoName.textContent = tempoName(bpm);
    const frac = (bpm - MIN_BPM) / (MAX_BPM - MIN_BPM);
    this.el.arc.style.strokeDasharray = `${frac * 0.75 * DIAL_C} ${DIAL_C}`;
    const ang = ((135 + frac * 270) * Math.PI) / 180;
    this.el.knob.setAttribute('cx', (100 + DIAL_R * Math.cos(ang)).toFixed(2));
    this.el.knob.setAttribute('cy', (100 + DIAL_R * Math.sin(ang)).toFixed(2));
  }

  private renderBeats() {
    const s = this.s;
    const host = this.el.beats;
    host.innerHTML = '';
    host.style.setProperty('--n', String(s.beats));
    this.beatEls = [];
    const groups = s.grouping ?? [s.beats];
    let i = 0;
    for (const size of groups) {
      const g = document.createElement('div');
      g.className = 'beat-group';
      g.style.setProperty('--size', String(size));
      for (let k = 0; k < size && i < s.beats; k++, i++) {
        const idx = i;
        const b = document.createElement('button');
        b.className = 'beat';
        b.dataset.accent = s.accents[idx];
        b.setAttribute('aria-label', `Beat ${idx + 1}: ${s.accents[idx]}`);
        b.innerHTML = `<i></i><span>${idx + 1}</span>`;
        b.addEventListener('click', () => {
          s.accents[idx] = nextAccent(s.accents[idx]);
          this.commit();
        });
        g.appendChild(b);
        this.beatEls.push(b);
      }
      host.appendChild(g);
    }
  }

  private onBeat(e: BeatEvent) {
    if (e.sub === 0) {
      this.beatEls.forEach((b, i) => b.classList.toggle('now', i === e.beat));
    }
    const p = this.el.pulse;
    p.dataset.level = e.level ?? 'silent';
    p.classList.remove('go');
    void p.offsetWidth;
    p.classList.add('go');
  }

  private clearBeat() {
    this.beatEls.forEach((b) => b.classList.remove('now'));
  }

  // ───────── dial ─────────

  private setupDial() {
    const dial = this.el.dial;
    let last: number | null = null;
    let acc = 0;
    const angle = (e: PointerEvent) => {
      const r = dial.getBoundingClientRect();
      return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI;
    };
    dial.addEventListener('pointerdown', (e) => {
      dial.setPointerCapture(e.pointerId);
      last = angle(e);
      acc = 0;
      dial.classList.add('dragging');
    });
    dial.addEventListener('pointermove', (e) => {
      if (last === null) return;
      const a = angle(e);
      let d = a - last;
      if (d > 180) d -= 360;
      if (d < -180) d += 360;
      last = a;
      acc += d;
      const steps = Math.trunc(acc / DEG_PER_BPM);
      if (steps) {
        acc -= steps * DEG_PER_BPM;
        this.setBpm(this.s.bpm + steps);
      }
    });
    const end = () => {
      last = null;
      dial.classList.remove('dragging');
    };
    dial.addEventListener('pointerup', end);
    dial.addEventListener('pointercancel', end);

    const ticks = $('dial-ticks');
    let svg = '';
    for (let i = 0; i <= 54; i++) {
      const a = ((135 + (i / 54) * 270) * Math.PI) / 180;
      const r1 = i % 9 === 0 ? 70 : 74;
      svg += `<line x1="${100 + r1 * Math.cos(a)}" y1="${100 + r1 * Math.sin(a)}" x2="${100 + 78 * Math.cos(a)}" y2="${100 + 78 * Math.sin(a)}" class="${i % 9 === 0 ? 'major' : ''}"/>`;
    }
    ticks.innerHTML = svg;
  }
}

interface Chip {
  label: string;
  on: boolean;
  onClick: () => void;
}

function chips(host: HTMLElement, items: Chip[], extra = '') {
  host.innerHTML = '';
  for (const c of items) {
    const b = document.createElement('button');
    b.className = `chip ${extra} ${c.on ? 'on' : ''}`;
    b.innerHTML = c.label;
    b.addEventListener('click', c.onClick);
    host.appendChild(b);
  }
}

/** Press-and-hold auto-repeat for steppers. */
function repeatButton(btn: HTMLElement, fn: () => void) {
  let delay: ReturnType<typeof setTimeout> | undefined;
  let rep: ReturnType<typeof setInterval> | undefined;
  const stop = () => {
    clearTimeout(delay);
    clearInterval(rep);
  };
  btn.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    fn();
    delay = setTimeout(() => (rep = setInterval(fn, 70)), 400);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach((ev) => btn.addEventListener(ev, stop));
  btn.addEventListener('contextmenu', (e) => e.preventDefault());
}

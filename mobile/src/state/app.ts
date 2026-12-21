import { clampBpm, defaultAccents, MAX_BEATS, type MetronomeSettings } from '@shared/metronome/pattern';
import { SOUNDS } from '@shared/metronome/sounds';
import { Store } from './store';

export interface TunerPrefs {
  instrument: string;
  tuning: string;
  auto: boolean;
  a4: number;
}

export const tunerStore = new Store<TunerPrefs>('tuner', { instrument: 'guitar6', tuning: 'standard', auto: true, a4: 440 });

const METRONOME_DEFAULTS: MetronomeSettings = {
  bpm: 100,
  beats: 4,
  noteValue: 4,
  grouping: null,
  accents: defaultAccents(4, null),
  subdivision: 1,
  sound: 'soft',
  volume: 0.9,
  gap: { enabled: false, play: 2, mute: 2 },
};

export const metronomeStore = new Store<MetronomeSettings>('metronome', METRONOME_DEFAULTS);

export async function hydrateStores() {
  await Promise.all([
    tunerStore.hydrate(),
    metronomeStore.hydrate((s) => {
      const beats = Math.min(MAX_BEATS, Math.max(1, s.beats));
      return {
        ...s,
        bpm: clampBpm(s.bpm),
        beats,
        gap: { ...METRONOME_DEFAULTS.gap, ...s.gap },
        accents: Array.isArray(s.accents) && s.accents.length === beats ? s.accents : defaultAccents(beats, s.grouping),
        sound: SOUNDS.some((x) => x.id === s.sound) ? s.sound : METRONOME_DEFAULTS.sound,
      };
    }),
  ]);
}

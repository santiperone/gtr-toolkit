import { applyPreset, clampBpm, defaultAccents, defaultGrouping, nextAccent, TapTempo, type PracticePreset } from '@shared/metronome/pattern';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useSyncExternalStore } from 'react';
import { MetronomeEngine } from '../audio/metronomeEngine';
import { keepAwake } from '../keepAwake';
import { metronomeStore, useMetronomeSettings } from '../state/hooks';

export const metronome = new MetronomeEngine(metronomeStore.get);
// Re-queue upcoming clicks whenever a setting changes, so changes are heard immediately.
metronomeStore.subscribe(() => metronome.settingsChanged());

const tapper = new TapTempo();
const set = metronomeStore.set;

function stop() {
  metronome.stop();
  keepAwake('metronome', false);
}

async function toggle() {
  if (metronome.running) return stop();
  void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  keepAwake('metronome', true);
  await metronome.start();
}

export function useMetronome() {
  const s = useMetronomeSettings();
  const { running, beat } = useSyncExternalStore(metronome.subscribe, metronome.getSnapshot, metronome.getSnapshot);

  // Leaving the tab stops it (the tuner needs a quiet mic); locking the screen does not.
  useFocusEffect(useCallback(() => stop, []));

  return {
    s,
    running,
    beat,
    toggle,
    set,
    setBpm: (bpm: number) => set({ bpm: clampBpm(bpm) }),
    tap: () => {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      const bpm = tapper.tap(performance.now());
      if (bpm) set({ bpm });
    },
    setMeter: (beats: number, noteValue = s.noteValue) => {
      const grouping = defaultGrouping(beats, noteValue);
      set({ beats, noteValue, grouping, accents: defaultAccents(beats, grouping) });
      metronome.restartBar();
    },
    setGrouping: (grouping: number[] | null) => set({ grouping, accents: defaultAccents(s.beats, grouping) }),
    cycleAccent: (i: number) => set({ accents: s.accents.map((a, j) => (j === i ? nextAccent(a) : a)) }),
    applyPreset: (p: PracticePreset) => set({ accents: applyPreset(p, s.beats, s.grouping) }),
  };
}

import { findInstrument, findTuning, isChromatic, tuningMidi } from '@shared/tuner/instruments';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { tunerStore, useTunerPrefs } from '../state/hooks';
import { tuner } from './controller';

export function useTuner() {
  const prefs = useTunerPrefs();
  const instrument = findInstrument(prefs.instrument);
  const tuning = findTuning(instrument, prefs.tuning);
  const chromatic = isChromatic(instrument);
  const strings = useMemo(() => tuningMidi(tuning), [tuning]);
  const snap = useSyncExternalStore(tuner.subscribe, tuner.getSnapshot, tuner.getSnapshot);

  useEffect(() => {
    tuner.configure({ key: `${instrument.id}/${tuning.id}`, strings, names: tuning.notes, auto: prefs.auto, a4: prefs.a4 });
  }, [instrument.id, tuning, strings, prefs.auto, prefs.a4]);

  // Listen while this tab is focused and the app is in the foreground.
  // The native mic permission is remembered, so this only prompts the first time.
  useFocusEffect(
    useCallback(() => {
      if (AppState.currentState === 'active') void tuner.start();
      const sub = AppState.addEventListener('change', (s) => void (s === 'active' ? tuner.start() : tuner.stop()));
      return () => {
        sub.remove();
        void tuner.stop();
      };
    }, []),
  );

  const selectString = useCallback((index: number) => {
    tunerStore.set({ auto: false });
    tuner.selectString(index);
  }, []);

  const setAuto = useCallback((auto: boolean) => tunerStore.set({ auto }), []);

  const { status, reading } = snap;
  const hint =
    status === 'starting'
      ? 'Starting microphone…'
      : (reading?.hint ??
        (status === 'denied' ? 'Microphone blocked — tap to open Settings' : status === 'error' ? 'Microphone unavailable — tap to retry' : tuner.idleHint()));

  return {
    ...snap,
    prefs,
    instrument,
    tuning,
    chromatic,
    strings,
    hint,
    listening: status === 'listening',
    activeString: reading?.stringIndex ?? (prefs.auto ? null : snap.selected),
    start: () => void tuner.start(),
    selectString,
    setAuto,
  };
}

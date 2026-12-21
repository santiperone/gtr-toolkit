import { metronomeStore, tunerStore } from './app';
import { useStore } from './store';

export { metronomeStore, tunerStore };

export const useTunerPrefs = () => useStore(tunerStore);
export const useMetronomeSettings = () => useStore(metronomeStore);

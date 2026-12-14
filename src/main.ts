import './styles.css';
import { registerSW } from 'virtual:pwa-register';
import { MetronomeUI } from './metronome/ui';
import { TunerUI } from './tuner/ui';

const tuner = new TunerUI();
const metronome = new MetronomeUI();

type Screen = 'tuner' | 'metronome';
let current: Screen = 'tuner';

function show(screen: Screen) {
  if (screen === current) return;
  current = screen;
  document.querySelectorAll<HTMLElement>('.screen').forEach((s) => s.classList.toggle('active', s.id === screen));
  document.querySelectorAll<HTMLElement>('.tab').forEach((t) => t.classList.toggle('active', t.dataset.screen === screen));
  // Only one of them owns the audio at a time: the mic would hear the clicks.
  if (screen === 'tuner') {
    metronome.deactivate();
    tuner.activate();
  } else {
    tuner.deactivate();
  }
}

document.querySelectorAll<HTMLElement>('.tab').forEach((t) => t.addEventListener('click', () => show(t.dataset.screen as Screen)));

document.addEventListener('visibilitychange', () => {
  if (current !== 'tuner') return;
  if (document.hidden) tuner.deactivate();
  else tuner.activate();
});

registerSW({ immediate: true });

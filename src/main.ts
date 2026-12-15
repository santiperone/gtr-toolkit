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

// Release the mic in the background, but only reopen it from a tap: iOS re-prompts for
// permission when getUserMedia runs without a user gesture.
document.addEventListener('visibilitychange', () => {
  if (current === 'tuner' && document.hidden) tuner.deactivate();
});

// A new version is fetched in the background and used on the next launch. Never reload a
// running page: it would kill the tuner mid-note (and re-prompt for the mic on iOS).
registerSW({ immediate: true, onNeedReload: () => {} });

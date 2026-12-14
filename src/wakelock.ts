// Keeps the screen awake while the tuner or metronome is active.
const holders = new Set<string>();
let sentinel: WakeLockSentinel | null = null;

async function sync() {
  const want = holders.size > 0 && document.visibilityState === 'visible';
  if (want && !sentinel && 'wakeLock' in navigator) {
    try {
      sentinel = await navigator.wakeLock.request('screen');
      sentinel.addEventListener('release', () => (sentinel = null));
    } catch {
      /* denied, e.g. low battery mode */
    }
  } else if (!want && sentinel) {
    await sentinel.release();
    sentinel = null;
  }
}

export function holdWakeLock(who: string, on: boolean) {
  if (on) holders.add(who);
  else holders.delete(who);
  void sync();
}

document.addEventListener('visibilitychange', () => void sync());

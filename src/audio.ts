let ctx: AudioContext | null = null;

/** One shared AudioContext; must first be touched inside a user gesture on iOS. */
export function getAudioContext(): AudioContext {
  if (!ctx) ctx = new AudioContext({ latencyHint: 'interactive' });
  return ctx;
}

/** Call synchronously from a tap/click handler. */
export function unlockAudio(): AudioContext {
  const c = getAudioContext();
  if (c.state !== 'running') void c.resume();
  // A silent one-sample buffer fully unlocks output on older iOS.
  const src = c.createBufferSource();
  src.buffer = c.createBuffer(1, 1, c.sampleRate);
  src.connect(c.destination);
  src.start();
  return c;
}

type SessionType = 'auto' | 'playback' | 'play-and-record';

/**
 * Safari 17+: "playback" lets the metronome sound even with the ring/silent switch on.
 * "play-and-record" is used while the tuner holds the mic.
 */
export function setAudioSession(type: SessionType) {
  const session = (navigator as Navigator & { audioSession?: { type: SessionType } }).audioSession;
  if (session) {
    try {
      session.type = type;
    } catch {
      /* not supported */
    }
  }
}

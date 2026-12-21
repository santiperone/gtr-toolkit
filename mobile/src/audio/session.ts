import { AudioContext, AudioManager } from 'react-native-audio-api';

let ctx: AudioContext | null = null;

export function audioContext(): AudioContext {
  ctx ??= new AudioContext();
  return ctx;
}

export type SessionMode = 'tuner' | 'metronome';
let current: SessionMode | null = null;

/**
 * Configures the iOS audio session for the active tool:
 * - tuner: play-and-record in measurement mode (no AGC, noise suppression or EQ on
 *   the mic), output to the loudspeaker for reference tones;
 * - metronome: plain playback at full volume, ignoring the silent switch, mixing
 *   with other apps so you can play along with music.
 */
export async function activateAudioSession(mode: SessionMode) {
  if (current !== mode) {
    AudioManager.setSystemOptions({
      ios:
        mode === 'tuner'
          ? { category: 'playAndRecord', mode: 'measurement', options: ['defaultToSpeaker', 'allowBluetoothA2DP'] }
          : { category: 'playback', mode: 'default', options: ['mixWithOthers'] },
    });
    current = mode;
  }
  await AudioManager.setAudioSessionActivity(true);
  const c = audioContext();
  if (c.state === 'suspended') await c.resume();
  return c;
}

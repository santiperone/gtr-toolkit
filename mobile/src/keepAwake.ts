import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';

const active = new Set<string>();

/** Keeps the screen on while `tag` is held; safe to call repeatedly in either direction. */
export function keepAwake(tag: 'tuner' | 'metronome', on: boolean) {
  if (on === active.has(tag)) return;
  if (on) {
    active.add(tag);
    activateKeepAwakeAsync(tag).catch(() => active.delete(tag));
  } else {
    active.delete(tag);
    deactivateKeepAwake(tag).catch(() => {});
  }
}

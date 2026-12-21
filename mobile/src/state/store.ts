import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSyncExternalStore } from 'react';

/** Tiny persisted store: state lives in memory, changes are saved to AsyncStorage. */
export class Store<T extends object> {
  private listeners = new Set<() => void>();

  constructor(
    private key: string,
    private state: T,
  ) {}

  get = () => this.state;

  set = (patch: Partial<T> | ((s: T) => Partial<T>)) => {
    const next = typeof patch === 'function' ? patch(this.state) : patch;
    this.state = { ...this.state, ...next };
    this.listeners.forEach((l) => l());
    void AsyncStorage.setItem(this.key, JSON.stringify(this.state)).catch(() => {});
  };

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => void this.listeners.delete(l);
  };

  async hydrate(sanitize: (loaded: T) => T = (s) => s) {
    try {
      const raw = await AsyncStorage.getItem(this.key);
      if (raw) this.state = sanitize({ ...this.state, ...JSON.parse(raw) });
    } catch {
      /* keep defaults */
    }
    this.listeners.forEach((l) => l());
  }
}

export function useStore<T extends object>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

import type { StateStorage } from './types';

export class BrowserStateStorage implements StateStorage {
  private listeners = new Map<string, Set<(value: string | null) => void>>();

  get(key: string): string | null {
    try { return localStorage.getItem(key); }
    catch { return null; }
  }

  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
      this.notify(key, value);
    } catch { /* storage full */ }
  }

  remove(key: string): void {
    try {
      localStorage.removeItem(key);
      this.notify(key, null);
    } catch { /* ignore */ }
  }

  subscribe(key: string, callback: (value: string | null) => void): () => void {
    if (!this.listeners.has(key)) this.listeners.set(key, new Set());
    this.listeners.get(key)?.add(callback);
    return () => { this.listeners.get(key)?.delete(callback); };
  }

  private notify(key: string, value: string | null): void {
    this.listeners.get(key)?.forEach((cb) => cb(value));
  }
}

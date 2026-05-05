// src/services/electronStateStorage.ts
import type { StateStorage } from './types';

export class ElectronStateStorage implements StateStorage {
  private api = window.electronAPI!;
  private listeners = new Map<string, Set<(value: string | null) => void>>();
  private unsubscribeIPC: (() => void) | null = null;

  constructor() {
    // Listen for state changes from other windows via IPC
    this.unsubscribeIPC = this.api.onStateChange((key, value) => {
      // Update local cache
      try {
        if (value !== null) {
          localStorage.setItem(key, value);
        } else {
          localStorage.removeItem(key);
        }
      } catch { /* storage full or unavailable */ }
      this.listeners.get(key)?.forEach((cb) => cb(value));
    });
  }

  get(key: string): string | null {
    // Synchronous fallback — Electron IPC is async, but interface is sync
    // Use localStorage as cache + IPC for cross-window sync
    try { return localStorage.getItem(key); }
    catch { return null; }
  }

  set(key: string, value: string): void {
    try { localStorage.setItem(key, value); } catch { /* full */ }
    this.api.setState(key, value);
    this.listeners.get(key)?.forEach((cb) => cb(value));
  }

  remove(key: string): void {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
    this.api.removeState(key);
    this.listeners.get(key)?.forEach((cb) => cb(null));
  }

  subscribe(key: string, callback: (value: string | null) => void): () => void {
    if (!this.listeners.has(key)) this.listeners.set(key, new Set());
    this.listeners.get(key)?.add(callback);
    return () => { this.listeners.get(key)?.delete(callback); };
  }
}

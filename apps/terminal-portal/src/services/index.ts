import type { StateStorage, WindowService, AuthStorage } from './types';
import { BrowserStateStorage } from './browserStateStorage';
import { BrowserWindowService } from './browserWindowService';
import { BrowserAuthStorage } from './browserAuthStorage';

function isElectron(): boolean {
  return typeof window !== 'undefined' && window.electronAPI?.isElectron === true;
}

// Lazy init — create correct implementation based on runtime
let _stateStorage: StateStorage | null = null;
let _windowService: WindowService | null = null;
let _authStorage: AuthStorage | null = null;

export function getStateStorage(): StateStorage {
  if (!_stateStorage) {
    if (isElectron()) {
      // Dynamic import to avoid bundling Electron code in web build
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { ElectronStateStorage } = require('./electronStateStorage') as typeof import('./electronStateStorage');
      _stateStorage = new ElectronStateStorage();
    } else {
      _stateStorage = new BrowserStateStorage();
    }
  }
  return _stateStorage;
}

export function getWindowService(): WindowService {
  if (!_windowService) {
    if (isElectron()) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { ElectronWindowService } = require('./electronWindowService') as typeof import('./electronWindowService');
      _windowService = new ElectronWindowService();
    } else {
      _windowService = new BrowserWindowService();
    }
  }
  return _windowService;
}

export function getAuthStorage(): AuthStorage {
  if (!_authStorage) {
    if (isElectron()) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { ElectronAuthStorage } = require('./electronAuthStorage') as typeof import('./electronAuthStorage');
      _authStorage = new ElectronAuthStorage();
    } else {
      _authStorage = new BrowserAuthStorage();
    }
  }
  return _authStorage;
}

// Backward compat — direct exports (browser default)
export const stateStorage: StateStorage = new BrowserStateStorage();
export const windowService: WindowService = new BrowserWindowService();
export const authStorage: AuthStorage = new BrowserAuthStorage();

export type { StateStorage, WindowService, AuthStorage };

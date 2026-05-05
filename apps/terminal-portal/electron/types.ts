// electron/types.ts
// Shared types between Main and Renderer processes

export interface ElectronAPI {
  // State sync
  getState: (key: string) => Promise<string | null>;
  setState: (key: string, value: string) => Promise<void>;
  removeState: (key: string) => Promise<void>;
  onStateChange: (callback: (key: string, value: string | null) => void) => () => void;

  // Auth (safeStorage)
  getToken: () => Promise<string | null>;
  setToken: (token: string) => Promise<void>;
  removeToken: () => Promise<void>;
  getUser: () => Promise<string | null>;
  setUser: (user: string) => Promise<void>;
  removeUser: () => Promise<void>;

  // Window management
  detachPanel: (panelId: number) => Promise<string | null>;
  dockPanel: (windowId: string, targetPanelId: number) => Promise<boolean>;
  listFloatingWindows: () => Promise<string[]>;
  closeWindow: () => void;
  minimizeWindow: () => void;
  maximizeWindow: () => void;
  isMaximized: () => Promise<boolean>;
  setAlwaysOnTop: (flag: boolean) => void;

  // Platform info
  isElectron: true;
  platform: 'darwin' | 'win32' | 'linux';
}

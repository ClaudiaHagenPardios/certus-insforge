export interface StateStorage {
  get(key: string): string | null;
  set(key: string, value: string): void;
  remove(key: string): void;
  subscribe(key: string, callback: (value: string | null) => void): () => void;
}

export interface WindowService {
  detachPanel(panelId: number): string | null;
  dockPanel(windowId: string, targetPanelId: number): boolean;
  listFloatingWindows(): string[];
  isElectron(): boolean;
}

export interface AuthStorage {
  getToken(): string | null;
  setToken(token: string): void;
  removeToken(): void;
  getUser(): string | null;
  setUser(user: string): void;
  removeUser(): void;
}

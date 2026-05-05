// src/services/electronAuthStorage.ts
import type { AuthStorage } from './types';

export class ElectronAuthStorage implements AuthStorage {
  private api = window.electronAPI!;
  private tokenCache: string | null = null;
  private userCache: string | null = null;

  getToken(): string | null {
    // Return cached value for sync access, refresh async in background
    this.api.getToken().then((t) => { this.tokenCache = t; });
    return this.tokenCache;
  }

  setToken(token: string): void {
    this.tokenCache = token;
    this.api.setToken(token);
  }

  removeToken(): void {
    this.tokenCache = null;
    this.api.removeToken();
  }

  getUser(): string | null {
    this.api.getUser().then((u) => { this.userCache = u; });
    return this.userCache;
  }

  setUser(user: string): void {
    this.userCache = user;
    this.api.setUser(user);
  }

  removeUser(): void {
    this.userCache = null;
    this.api.removeUser();
  }
}

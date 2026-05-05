import type { AuthStorage } from './types';

const TOKEN_KEY = 'certus_token';
const USER_KEY = 'certus_user';

export class BrowserAuthStorage implements AuthStorage {
  getToken(): string | null {
    try { return localStorage.getItem(TOKEN_KEY); }
    catch { return null; }
  }

  setToken(token: string): void {
    try { localStorage.setItem(TOKEN_KEY, token); }
    catch { /* full */ }
  }

  removeToken(): void {
    try { localStorage.removeItem(TOKEN_KEY); }
    catch { /* ignore */ }
  }

  getUser(): string | null {
    try { return localStorage.getItem(USER_KEY); }
    catch { return null; }
  }

  setUser(user: string): void {
    try { localStorage.setItem(USER_KEY, user); }
    catch { /* full */ }
  }

  removeUser(): void {
    try { localStorage.removeItem(USER_KEY); }
    catch { /* ignore */ }
  }
}

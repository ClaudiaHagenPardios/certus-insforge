// electron/ipc/authHandlers.ts
import { ipcMain, safeStorage } from 'electron';
import { IPC } from './channels';

// In-memory cache for decrypted values (avoid repeated decrypt)
const authCache = new Map<string, string>();

function encrypt(value: string): Buffer {
  return safeStorage.encryptString(value);
}

function decrypt(buffer: Buffer): string {
  return safeStorage.decryptString(buffer);
}

// File-based storage for encrypted tokens (survives app restart)
import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';

function getStoragePath(): string {
  return path.join(app.getPath('userData'), 'auth');
}

function ensureStorageDir(): void {
  const dir = getStoragePath();
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function readEncrypted(key: string): string | null {
  // Check cache first
  const cached = authCache.get(key);
  if (cached) return cached;

  try {
    const filePath = path.join(getStoragePath(), `${key}.enc`);
    if (!fs.existsSync(filePath)) return null;
    const buffer = fs.readFileSync(filePath);
    const decrypted = decrypt(buffer);
    authCache.set(key, decrypted);
    return decrypted;
  } catch {
    return null;
  }
}

function writeEncrypted(key: string, value: string): void {
  ensureStorageDir();
  const encrypted = encrypt(value);
  const filePath = path.join(getStoragePath(), `${key}.enc`);
  fs.writeFileSync(filePath, encrypted);
  authCache.set(key, value);
}

function removeEncrypted(key: string): void {
  try {
    const filePath = path.join(getStoragePath(), `${key}.enc`);
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    authCache.delete(key);
  } catch { /* ignore */ }
}

export function registerAuthHandlers(): void {
  ipcMain.handle(IPC.AUTH_GET_TOKEN, () => readEncrypted('token'));
  ipcMain.handle(IPC.AUTH_SET_TOKEN, (_event, token: string) => writeEncrypted('token', token));
  ipcMain.handle(IPC.AUTH_REMOVE_TOKEN, () => removeEncrypted('token'));
  ipcMain.handle(IPC.AUTH_GET_USER, () => readEncrypted('user'));
  ipcMain.handle(IPC.AUTH_SET_USER, (_event, user: string) => writeEncrypted('user', user));
  ipcMain.handle(IPC.AUTH_REMOVE_USER, () => removeEncrypted('user'));
}

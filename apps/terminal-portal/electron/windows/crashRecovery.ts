// electron/windows/crashRecovery.ts
import fs from 'node:fs';
import path from 'node:path';
import { app } from 'electron';
import { getStateSnapshot, restoreStateSnapshot } from '../ipc/stateSync';

const RECOVERY_FILE = 'terminal-state-recovery.json';
const PERSIST_INTERVAL_MS = 2000;

let persistTimer: ReturnType<typeof setInterval> | null = null;

function getRecoveryPath(): string {
  return path.join(app.getPath('userData'), RECOVERY_FILE);
}

export function startStatePersistence(): void {
  persistTimer = setInterval(() => {
    try {
      const snapshot = getStateSnapshot();
      const data = JSON.stringify({
        timestamp: Date.now(),
        state: snapshot,
      });
      fs.writeFileSync(getRecoveryPath(), data, 'utf-8');
    } catch {
      // Best-effort — don't crash on write failure
    }
  }, PERSIST_INTERVAL_MS);
}

export function stopStatePersistence(): void {
  if (persistTimer) {
    clearInterval(persistTimer);
    persistTimer = null;
  }
}

export function restoreFromCrash(): boolean {
  try {
    const filePath = getRecoveryPath();
    if (!fs.existsSync(filePath)) return false;

    const raw = fs.readFileSync(filePath, 'utf-8');
    const data = JSON.parse(raw) as { timestamp: number; state: Record<string, string> };

    // Only restore if snapshot is less than 1 hour old
    const ageMs = Date.now() - data.timestamp;
    if (ageMs > 3_600_000) {
      fs.unlinkSync(filePath);
      return false;
    }

    restoreStateSnapshot(data.state);
    return true;
  } catch {
    return false;
  }
}

// Force save on app quit (graceful shutdown)
export function saveOnQuit(): void {
  app.on('before-quit', () => {
    stopStatePersistence();
    try {
      const snapshot = getStateSnapshot();
      fs.writeFileSync(getRecoveryPath(), JSON.stringify({
        timestamp: Date.now(),
        state: snapshot,
      }), 'utf-8');
    } catch { /* best-effort */ }
  });
}

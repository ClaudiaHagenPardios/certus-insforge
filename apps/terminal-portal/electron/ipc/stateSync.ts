// electron/ipc/stateSync.ts
import { ipcMain, BrowserWindow } from 'electron';
import { IPC } from './channels';

// Main Process holds the authoritative state copy
const stateStore = new Map<string, string>();

export function registerStateSyncHandlers(): void {
  ipcMain.handle(IPC.STATE_GET, (_event, key: string) => {
    return stateStore.get(key) ?? null;
  });

  ipcMain.handle(IPC.STATE_SET, (event, key: string, value: string) => {
    stateStore.set(key, value);
    // Broadcast to ALL windows except sender
    const senderWebContents = event.sender;
    for (const win of BrowserWindow.getAllWindows()) {
      if (win.webContents !== senderWebContents && !win.isDestroyed()) {
        win.webContents.send(IPC.STATE_CHANGED, key, value);
      }
    }
  });

  ipcMain.handle(IPC.STATE_REMOVE, (event, key: string) => {
    stateStore.delete(key);
    const senderWebContents = event.sender;
    for (const win of BrowserWindow.getAllWindows()) {
      if (win.webContents !== senderWebContents && !win.isDestroyed()) {
        win.webContents.send(IPC.STATE_CHANGED, key, null);
      }
    }
  });
}

// Export for crash recovery — get full state snapshot
export function getStateSnapshot(): Record<string, string> {
  return Object.fromEntries(stateStore);
}

// Restore state from snapshot (after crash)
export function restoreStateSnapshot(snapshot: Record<string, string>): void {
  stateStore.clear();
  for (const [key, value] of Object.entries(snapshot)) {
    stateStore.set(key, value);
  }
}

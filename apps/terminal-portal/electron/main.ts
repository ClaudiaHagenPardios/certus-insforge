// electron/main.ts — Certus Terminal Main Process
import { app, BrowserWindow } from 'electron';
import { registerStateSyncHandlers } from './ipc/stateSync';
import { registerAuthHandlers } from './ipc/authHandlers';
import { registerWindowHandlers } from './ipc/windowHandlers';
import { createMainWindow } from './windows/windowManager';
import { restoreFromCrash, startStatePersistence, saveOnQuit } from './windows/crashRecovery';

app.whenReady().then(() => {
  // 1. Register all IPC handlers before creating windows
  registerStateSyncHandlers();
  registerAuthHandlers();
  registerWindowHandlers();

  // 2. Restore state from crash recovery (if available)
  restoreFromCrash();

  // 3. Start state persistence (every 2s)
  startStatePersistence();
  saveOnQuit();

  // 4. Create main window
  createMainWindow();

  // macOS: re-create window when dock icon clicked
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  app.quit();
});

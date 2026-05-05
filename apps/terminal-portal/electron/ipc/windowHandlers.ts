// electron/ipc/windowHandlers.ts
import { ipcMain, BrowserWindow } from 'electron';
import { IPC } from './channels';
import { createFloatingWindow, dockFloatingWindow, listFloatingWindowIds } from '../windows/windowManager';

export function registerWindowHandlers(): void {
  ipcMain.handle(IPC.WINDOW_DETACH, (_event, panelId: number) => {
    return createFloatingWindow(panelId);
  });

  ipcMain.handle(IPC.WINDOW_DOCK, (_event, windowId: string, _targetPanelId: number) => {
    return dockFloatingWindow(windowId);
  });

  ipcMain.handle(IPC.WINDOW_LIST, () => {
    return listFloatingWindowIds();
  });

  ipcMain.on(IPC.WINDOW_CLOSE, (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    win?.close();
  });

  ipcMain.on(IPC.WINDOW_MINIMIZE, (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    win?.minimize();
  });

  ipcMain.on(IPC.WINDOW_MAXIMIZE, (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win?.isMaximized()) {
      win.unmaximize();
    } else {
      win?.maximize();
    }
  });

  ipcMain.handle(IPC.WINDOW_IS_MAXIMIZED, (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    return win?.isMaximized() ?? false;
  });

  ipcMain.on(IPC.WINDOW_ALWAYS_ON_TOP, (event, flag: boolean) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    win?.setAlwaysOnTop(flag);
  });
}

// electron/windows/windowManager.ts
import { BrowserWindow } from 'electron';
import path from 'node:path';

interface ManagedWindow {
  id: string;
  window: BrowserWindow;
  panelId: number | null;  // null for main windows
  monitorIndex: number;
}

const windows = new Map<string, ManagedWindow>();
let mainWindowId: string | null = null;

function generateWindowId(): string {
  return `win_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
}

function getPreloadPath(): string {
  return path.join(__dirname, '../preload/preload.mjs');
}

function getRendererURL(): string {
  if (process.env.ELECTRON_RENDERER_URL) {
    // In Electron, go directly to /workspace (skip web login page)
    return process.env.ELECTRON_RENDERER_URL + '/workspace';
  }
  return `file://${path.join(__dirname, '../../dist/index.html')}`;
}

export function createMainWindow(): BrowserWindow {
  const win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 600,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 12, y: 10 },
    backgroundColor: '#000000',
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const id = generateWindowId();
  mainWindowId = id;
  windows.set(id, { id, window: win, panelId: null, monitorIndex: 0 });

  const url = getRendererURL();

  if (url.startsWith('http')) {
    win.loadURL(url);
  } else {
    win.loadFile(url.replace('file://', ''));
  }

  win.on('closed', () => { windows.delete(id); mainWindowId = null; });

  return win;
}

export function createFloatingWindow(panelId: number): string | null {
  const parentEntry = mainWindowId ? windows.get(mainWindowId) : null;
  const parent = parentEntry?.window;

  const win = new BrowserWindow({
    width: 600,
    height: 500,
    minWidth: 300,
    minHeight: 200,
    parent: parent ?? undefined,
    titleBarStyle: 'hiddenInset',
    trafficLightPosition: { x: 8, y: 8 },
    backgroundColor: '#000000',
    webPreferences: {
      preload: getPreloadPath(),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  const id = generateWindowId();
  windows.set(id, { id, window: win, panelId, monitorIndex: 0 });

  // Load same app but with panel query param
  const url = getRendererURL();
  const separator = url.includes('?') ? '&' : '?';
  const fullUrl = `${url}${separator}floatingPanel=${panelId}`;

  if (fullUrl.startsWith('http')) {
    win.loadURL(fullUrl);
  } else {
    win.loadFile(fullUrl.replace('file://', ''));
  }

  win.on('closed', () => { windows.delete(id); });

  return id;
}

export function dockFloatingWindow(windowId: string): boolean {
  const entry = windows.get(windowId);
  if (!entry || !entry.panelId) return false;
  if (!entry.window.isDestroyed()) entry.window.close();
  windows.delete(windowId);
  return true;
}

export function listFloatingWindowIds(): string[] {
  return Array.from(windows.values())
    .filter((w) => w.panelId !== null)
    .map((w) => w.id);
}

export function getMainWindow(): BrowserWindow | null {
  const entry = mainWindowId ? windows.get(mainWindowId) : null;
  return entry?.window ?? null;
}

export function getAllWindows(): BrowserWindow[] {
  return Array.from(windows.values()).map((w) => w.window);
}

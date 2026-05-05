// electron/preload.ts
import { contextBridge, ipcRenderer } from 'electron';
import type { ElectronAPI } from './types';

const api: ElectronAPI = {
  // State sync
  getState: (key) => ipcRenderer.invoke('state:get', key),
  setState: (key, value) => ipcRenderer.invoke('state:set', key, value),
  removeState: (key) => ipcRenderer.invoke('state:remove', key),
  onStateChange: (callback) => {
    const handler = (_event: Electron.IpcRendererEvent, key: string, value: string | null) => callback(key, value);
    ipcRenderer.on('state:changed', handler);
    return () => { ipcRenderer.removeListener('state:changed', handler); };
  },

  // Auth
  getToken: () => ipcRenderer.invoke('auth:getToken'),
  setToken: (token) => ipcRenderer.invoke('auth:setToken', token),
  removeToken: () => ipcRenderer.invoke('auth:removeToken'),
  getUser: () => ipcRenderer.invoke('auth:getUser'),
  setUser: (user) => ipcRenderer.invoke('auth:setUser', user),
  removeUser: () => ipcRenderer.invoke('auth:removeUser'),

  // Window management
  detachPanel: (panelId) => ipcRenderer.invoke('window:detach', panelId),
  dockPanel: (windowId, targetPanelId) => ipcRenderer.invoke('window:dock', windowId, targetPanelId),
  listFloatingWindows: () => ipcRenderer.invoke('window:list'),
  closeWindow: () => ipcRenderer.send('window:close'),
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  isMaximized: () => ipcRenderer.invoke('window:isMaximized'),
  setAlwaysOnTop: (flag) => ipcRenderer.send('window:alwaysOnTop', flag),

  // Platform
  isElectron: true,
  platform: process.platform as 'darwin' | 'win32' | 'linux',
};

contextBridge.exposeInMainWorld('electronAPI', api);

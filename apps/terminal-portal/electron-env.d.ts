/// <reference types="vite/client" />

interface Window {
  electronAPI?: import('./electron/types').ElectronAPI;
}

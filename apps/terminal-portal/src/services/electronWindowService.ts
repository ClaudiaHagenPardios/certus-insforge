// src/services/electronWindowService.ts
import type { WindowService } from './types';

export class ElectronWindowService implements WindowService {
  private api = window.electronAPI!;

  detachPanel(panelId: number): string | null {
    // Fire-and-forget — the IPC is async but we return synchronously
    // The actual window creation happens in the Main Process
    this.api.detachPanel(panelId);
    return `pending_${panelId}`;
  }

  dockPanel(windowId: string, targetPanelId: number): boolean {
    this.api.dockPanel(windowId, targetPanelId);
    return true;
  }

  listFloatingWindows(): string[] {
    // This would need to be async in practice — return empty for sync interface
    return [];
  }

  isElectron(): boolean {
    return true;
  }
}

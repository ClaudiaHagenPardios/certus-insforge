import type { WindowService } from './types';

export class BrowserWindowService implements WindowService {
  detachPanel(_panelId: number): string | null {
    return null;
  }

  dockPanel(_windowId: string, _targetPanelId: number): boolean {
    return false;
  }

  listFloatingWindows(): string[] {
    return [];
  }

  isElectron(): boolean {
    return false;
  }
}

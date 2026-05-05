import { useTerminalStore } from '../stores/terminalStore';
import type { LayoutMode } from '../types/terminal';

export function applyLayoutWithAnimation(mode: LayoutMode): void {
  const canvas = document.querySelector('.window-canvas') as HTMLElement | null;
  if (!canvas) return;

  const w = canvas.offsetWidth;
  const h = canvas.offsetHeight;
  if (w === 0 || h === 0) return;

  // Simply update the store. React handles rendering — NO direct DOM manipulation.
  useTerminalStore.getState().applyLayoutToWindows(mode, w, h);
}

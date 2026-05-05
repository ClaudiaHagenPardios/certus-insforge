import { useEffect } from 'react';
import { useTerminalStore } from '../stores/terminalStore';
import { useKeyboardLayer } from './useKeyboardLayer';
import { handleWindowKey } from './windowKeys';
import { handlePanelKey } from './panelKeys';

export function KeyboardLayerManager() {
  useKeyboardLayer();

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Check ACTUAL focus state, not the possibly-stale store value
      const active = document.activeElement;
      const tag = active?.tagName?.toLowerCase();
      const isInputFocused = tag === 'input' || tag === 'textarea' || tag === 'select' || active?.hasAttribute('contenteditable');

      if (isInputFocused) {
        // Only Escape escapes from input mode
        if (e.key === 'Escape') {
          e.preventDefault();
          (active as HTMLElement)?.blur();
        }
        return;  // Don't process ANY other keys when in an input
      }

      const layer = useTerminalStore.getState().keyboardLayer;

      if (layer === 'panel') {
        // In panel mode: Escape goes back to window mode
        if (e.key === 'Escape') {
          e.preventDefault();
          useTerminalStore.getState().focusPanelWindow(null);
          return;
        }
        // Panel-specific keys — if handled, don't fall through to window keys
        const focusedId = useTerminalStore.getState().focusedPanelWindowId;
        if (focusedId && handlePanelKey(e, focusedId)) return;
      }

      if (layer === 'window' || layer === 'panel') {
        handleWindowKey(e);
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return null; // This component only handles events, renders nothing
}

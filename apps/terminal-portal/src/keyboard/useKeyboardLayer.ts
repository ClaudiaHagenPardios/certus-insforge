import { useEffect } from 'react';
import { useTerminalStore } from '../stores/terminalStore';

export function useKeyboardLayer() {
  useEffect(() => {
    const detect = () => {
      const active = document.activeElement;
      const tag = active?.tagName?.toLowerCase();
      const isEditable = active?.hasAttribute('contenteditable');
      const isInput = tag === 'input' || tag === 'textarea' || tag === 'select' || isEditable;

      const store = useTerminalStore.getState();

      if (isInput) {
        if (store.keyboardLayer !== 'input') store.setKeyboardLayer('input');
      } else if (store.focusedPanelWindowId) {
        if (store.keyboardLayer !== 'panel') store.setKeyboardLayer('panel');
      } else {
        if (store.keyboardLayer !== 'window') store.setKeyboardLayer('window');
      }
    };

    // Detect on focus changes
    document.addEventListener('focusin', detect);
    document.addEventListener('focusout', detect);
    // Also detect periodically (fallback)
    const interval = setInterval(detect, 200);

    return () => {
      document.removeEventListener('focusin', detect);
      document.removeEventListener('focusout', detect);
      clearInterval(interval);
    };
  }, []);
}

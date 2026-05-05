import { useTerminalStore } from '../stores/terminalStore';
import { popUndo, popRedo } from '../windows/undoStack';
import type { PanelWindowState } from '../windows/types';

export function handleWindowKey(e: KeyboardEvent): boolean {
  const store = useTerminalStore.getState();
  const key = e.key;

  // + key → open panel picker
  if (key === '+' || key === '=') {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('open-panel-picker'));
    return true;
  }

  // T → open CMD bar
  if (key === 't' || key === 'T') {
    e.preventDefault();
    const cmdInput = document.querySelector('.command-bar__input') as HTMLInputElement | null;
    cmdInput?.focus();
    return true;
  }

  // L → open layout picker
  if (key === 'l' || key === 'L') {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('open-layout-picker'));
    return true;
  }

  // M → mission control
  if (key === 'm' || key === 'M') {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('toggle-mission-control'));
    return true;
  }

  // 1-9 → focus panel window by index
  if (key >= '1' && key <= '9') {
    e.preventDefault();
    const idx = parseInt(key, 10) - 1;
    const win = store.panelWindows[idx];
    if (win) {
      store.bringToFront(win.id);
      store.focusPanelWindow(win.id);
    }
    return true;
  }

  // Tab → cycle to next panel
  if (key === 'Tab' && !e.shiftKey) {
    e.preventDefault();
    const windows = store.panelWindows;
    if (windows.length === 0) return true;
    const currentIdx = windows.findIndex((w) => w.id === store.focusedPanelWindowId);
    const nextIdx = (currentIdx + 1) % windows.length;
    const next = windows[nextIdx];
    if (next) {
      store.bringToFront(next.id);
      store.focusPanelWindow(next.id);
    }
    return true;
  }

  // Shift+Tab → cycle to previous panel
  if (key === 'Tab' && e.shiftKey) {
    e.preventDefault();
    const windows = store.panelWindows;
    if (windows.length === 0) return true;
    const currentIdx = windows.findIndex((w) => w.id === store.focusedPanelWindowId);
    const prevIdx = (currentIdx - 1 + windows.length) % windows.length;
    const prev = windows[prevIdx];
    if (prev) {
      store.bringToFront(prev.id);
      store.focusPanelWindow(prev.id);
    }
    return true;
  }

  // F → fullscreen toggle on focused panel
  if (key === 'f' || key === 'F') {
    if (store.focusedPanelWindowId) {
      e.preventDefault();
      const win = store.panelWindows.find((w) => w.id === store.focusedPanelWindowId);
      if (win?.isMaximized) {
        store.restorePanelWindow(win.id);
      } else if (win) {
        store.maximizePanelWindow(win.id);
      }
      return true;
    }
  }

  // Q → close focused panel
  if (key === 'q' || key === 'Q') {
    if (store.focusedPanelWindowId) {
      e.preventDefault();
      store.closePanelWindow(store.focusedPanelWindowId);
      store.focusPanelWindow(null);
      return true;
    }
  }

  // Escape → close overlays, unfocus panel
  if (key === 'Escape') {
    e.preventDefault();
    window.dispatchEvent(new CustomEvent('close-all-overlays'));
    store.focusPanelWindow(null);
    return true;
  }

  // Ctrl+Z → undo
  if (e.ctrlKey && key === 'z' && !e.shiftKey) {
    e.preventDefault();
    const entry = popUndo();
    if (entry && entry.type === 'close' && entry.before) {
      const before = entry.before as PanelWindowState;
      useTerminalStore.setState((state) => ({
        panelWindows: [...state.panelWindows, before as PanelWindowState],
      }));
    } else if (entry && entry.type === 'move' && entry.before) {
      const before = entry.before as Partial<PanelWindowState>;
      if (before.position) {
        store.movePanelWindow(entry.windowId, before.position);
      }
    } else if (entry && entry.type === 'resize' && entry.before) {
      const before = entry.before as Partial<PanelWindowState>;
      if (before.size) {
        store.resizePanelWindow(entry.windowId, before.size);
      }
    }
    return true;
  }

  // Ctrl+Shift+Z → redo
  if (e.ctrlKey && e.shiftKey && (key === 'Z' || key === 'z')) {
    e.preventDefault();
    const entry = popRedo();
    if (entry && entry.type === 'close' && entry.after) {
      useTerminalStore.setState((state) => ({
        panelWindows: state.panelWindows.filter((w) => w.id !== entry.windowId),
      }));
    } else if (entry && entry.type === 'move' && entry.after) {
      const after = entry.after as Partial<PanelWindowState>;
      if (after.position) {
        store.movePanelWindow(entry.windowId, after.position);
      }
    } else if (entry && entry.type === 'resize' && entry.after) {
      const after = entry.after as Partial<PanelWindowState>;
      if (after.size) {
        store.resizePanelWindow(entry.windowId, after.size);
      }
    }
    return true;
  }

  // F1-F9 → load F-key module (reuse existing panel if already open)
  if (key.startsWith('F') && key.length <= 3) {
    const fNum = parseInt(key.slice(1), 10);
    if (fNum >= 1 && fNum <= 9) {
      const module = Object.values(store.registry).find((m) => m.fkey === `F${fNum}`);
      if (module) {
        e.preventDefault();
        // Check if module is already open — bring to front instead of creating new
        const existingPanel = store.panels.find((p) => p.moduleId === module.id);
        if (existingPanel) {
          const existingWindow = store.panelWindows.find((w) => w.panelId === existingPanel.id);
          if (existingWindow) {
            store.bringToFront(existingWindow.id);
            store.focusPanelWindow(existingWindow.id);
            if (existingWindow.isMinimized) store.restorePanelWindow(existingWindow.id);
            return true;
          }
        }
        store.createPanelWindowAction(module.id);
        return true;
      }
    }
  }

  return false;
}

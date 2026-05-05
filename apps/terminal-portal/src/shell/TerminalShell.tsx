import { useEffect } from 'react';
import { useThemeStore } from '../stores/themeStore';
import { useTerminalStore } from '../stores/terminalStore';
import { PANEL_REGISTRY } from '../modules/registry';
import { useWorkspacePersistence } from '../hooks/useWorkspacePersistence';
import { KeyboardLayerManager } from '../keyboard/KeyboardLayerManager';
import { PanelPicker } from '../keyboard/PanelPicker';
import { MissionControl } from '../keyboard/MissionControl';
import { usePanelLinking } from '../hooks/usePanelLinking';
import { WorkspaceTabBar } from './WorkspaceTabBar';
import { ModularTopBar } from './topbar/ModularTopBar';
import { WindowCanvas } from '../windows/WindowCanvas';
import { createPanelWindow } from '../windows/types';
import { calculateGridPositions } from '../windows/snapEngine';
import { StatusBar } from './StatusBar';
import './TerminalShell.scss';

export function TerminalShell() {
  const applyTheme = useThemeStore((s) => s.applyTheme);
  const highContrast = useThemeStore((s) => s.highContrast);

  useWorkspacePersistence();
  // KeyboardLayerManager is rendered in JSX (renders null)
  usePanelLinking();

  useEffect(() => {
    applyTheme();
  }, [applyTheme]);

  useEffect(() => {
    useTerminalStore.setState({ registry: PANEL_REGISTRY });
  }, []);

  const activeTabId = useTerminalStore((s) => s.activeTabId);

  // Initialize or re-apply panel window positions on mount and tab switch
  // ALWAYS re-calculate from canvas size to prevent stale sizes from localStorage
  useEffect(() => {
    const timer = requestAnimationFrame(() => {
      const store = useTerminalStore.getState();
      if (store.panels.length === 0) return;

      const canvasEl = document.querySelector('.window-canvas') as HTMLElement | null;
      const w = canvasEl?.offsetWidth || window.innerWidth - 52;
      const h = canvasEl?.offsetHeight || window.innerHeight - 74;

      if (w < 100 || h < 100) return; // Canvas not ready

      if (store.panelWindows.length === 0) {
        // First boot or new tab with no windows: create from panels using grid layout
        const cells = calculateGridPositions(store.layout, w, h);
        const windows = store.panels.map((panel, i) => {
          const cell = cells[i];
          return createPanelWindow(
            panel.id,
            cell ? cell.position : { x: 20 + i * 30, y: 20 + i * 30 },
            cell ? cell.size : { width: Math.floor(w / 2), height: Math.floor(h / 2) },
            i + 1,
          );
        });
        useTerminalStore.setState({ panelWindows: windows, nextZIndex: windows.length + 1 });
      } else {
        // Check if windows were created with default small size (500x400 from tab switch)
        // If so, apply grid layout to fit the canvas
        const firstWin = store.panelWindows[0];
        const isDefaultSize = firstWin && firstWin.size.width === 500 && firstWin.size.height === 400;
        if (isDefaultSize && store.panelWindows.length > 1) {
          const cells = calculateGridPositions(store.layout, w, h);
          const windows = store.panelWindows.map((win, i) => {
            const cell = cells[i];
            if (cell) return { ...win, position: cell.position, size: cell.size };
            return win;
          });
          useTerminalStore.setState({ panelWindows: windows });
        } else {
          // Subsequent loads: re-apply current layout to fix any stale sizes
          const activeLayout = store.activeLayout;
          if (activeLayout && activeLayout !== 'free') {
            store.applyLayoutToWindows(activeLayout, w, h);
          }
        }
      }
    });
    return () => cancelAnimationFrame(timer);
  }, [activeTabId]);

  return (
    <div className={`terminal-shell ${highContrast ? 'terminal--high-contrast' : ''}`}>
      <KeyboardLayerManager />
      <WorkspaceTabBar />
      <ModularTopBar />
      <div className="terminal-shell__breaking-strip" id="breaking-strip">
        {/* Breaking strip — populated by NTF module */}
      </div>
      <WindowCanvas />
      <PanelPicker />
      <MissionControl />
      <StatusBar />
    </div>
  );
}

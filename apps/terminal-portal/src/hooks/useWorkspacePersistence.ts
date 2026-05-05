import { useEffect, useRef } from 'react';
import { useTerminalStore } from '../stores/terminalStore';

const STORAGE_KEY = 'certus_terminal_state';
const DEBOUNCE_MS = 2000;

export function useWorkspacePersistence() {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.layout) useTerminalStore.getState().setLayout(parsed.layout);
      }
    } catch {
      /* start fresh */
    }

    const unsub = useTerminalStore.subscribe(
      (state) => ({
        layout: state.layout,
        panels: state.panels,
        workspaceTabs: state.workspaceTabs,
        activeTabId: state.activeTabId,
        isSidebarCollapsed: state.isSidebarCollapsed,
        globalDensity: state.globalDensity,
      }),
      (slice) => {
        if (timerRef.current) clearTimeout(timerRef.current);
        timerRef.current = setTimeout(() => {
          try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(slice));
          } catch {
            /* storage full */
          }
        }, DEBOUNCE_MS);
      },
      { equalityFn: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
    );

    return () => {
      unsub();
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);
}

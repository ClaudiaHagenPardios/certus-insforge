import { useEffect, useRef } from 'react';
import { useTerminalStore } from '../stores/terminalStore';

export function useLayoutUndo() {
  const prevIndexRef = useRef(useTerminalStore.getState().layoutHistoryIndex);

  useEffect(() => {
    const unsub = useTerminalStore.subscribe(
      (state) => state.layoutHistoryIndex,
      (index) => {
        const prev = prevIndexRef.current;
        prevIndexRef.current = index;

        if (index < prev) {
          const snapshot = useTerminalStore.getState().layoutHistory[index];
          if (snapshot) {
            // Future: show toast notification for undo
            // e.g. toast(`Undo: ${snapshot.description}`)
          }
        } else if (index > prev) {
          const snapshot = useTerminalStore.getState().layoutHistory[index];
          if (snapshot) {
            // Future: show toast notification for redo
            // e.g. toast(`Redo: ${snapshot.description}`)
          }
        }
      },
    );

    return unsub;
  }, []);
}

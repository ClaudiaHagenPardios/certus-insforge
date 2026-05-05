import { useEffect } from 'react';
import { useTerminalStore } from '../stores/terminalStore';

export function usePanelLinking() {
  useEffect(() => {
    const unsub = useTerminalStore.subscribe(
      (state) => state.linkGroups.map((g) => ({ id: g.id, contextValue: g.contextValue, linkedPanelIds: g.linkedPanelIds, anchorPanelId: g.anchorPanelId })),
      (groups) => {
        const store = useTerminalStore.getState();

        for (const group of groups) {
          if (group.contextValue === null) continue;

          const allPanelIds = [
            ...(group.anchorPanelId !== null ? [group.anchorPanelId] : []),
            ...group.linkedPanelIds,
          ];

          for (const panelId of allPanelIds) {
            const panel = store.panels.find((p) => p.id === panelId);
            if (!panel || !panel.moduleId) continue;

            const fullGroup = store.linkGroups.find((g) => g.id === group.id);
            if (!fullGroup) continue;

            const paramKey = fullGroup.contextType;
            if (panel.params[paramKey] !== group.contextValue) {
              store.loadModule(panelId, panel.moduleId, {
                ...panel.params,
                [paramKey]: group.contextValue,
              });
            }
          }
        }
      },
      { equalityFn: (a, b) => JSON.stringify(a) === JSON.stringify(b) },
    );

    return unsub;
  }, []);
}

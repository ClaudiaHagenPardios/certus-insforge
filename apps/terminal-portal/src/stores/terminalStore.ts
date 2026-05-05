import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import type {
  LayoutMode,
  LinkGroupId,
  PanelState,
  LinkGroup,
  WorkspaceTabState,
  TabGroup,
  LayoutSnapshot,
  PanelBadge,
  DensityMode,
  ReplayState,
  ConditionalFormatRule,
  TabSoundProfile,
} from '../types/terminal';
import {
  createEmptyPanel,
  createDefaultPanels,
  LAYOUT_CONFIGS,
} from '../types/terminal';
import type { ModuleRegistry } from '../types/modules';
import type { PanelWindowState } from '../windows/types';
import { createPanelWindow } from '../windows/types';
import { calculateGridPositions } from '../windows/snapEngine';
import { pushUndo } from '../windows/undoStack';

const MAX_LAYOUT_HISTORY = 20;
const MAX_COMMAND_HISTORY = 50;

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function createDefaultLinkGroups(): LinkGroup[] {
  return [
    { id: 'A', label: 'Position', contextType: 'case_id', contextValue: null, colour: '#1158c7', anchorPanelId: null, linkedPanelIds: [], isActive: false },
    { id: 'B', label: 'Compare', contextType: 'compare_set', contextValue: null, colour: '#3fb950', anchorPanelId: null, linkedPanelIds: [], isActive: false },
    { id: 'C', label: 'Review', contextType: 'desk_id', contextValue: null, colour: '#d29922', anchorPanelId: null, linkedPanelIds: [], isActive: false },
    { id: 'D', label: 'Desk', contextType: 'route_id', contextValue: null, colour: '#a371f7', anchorPanelId: null, linkedPanelIds: [], isActive: false },
  ];
}

function createDefaultTab(): WorkspaceTabState {
  return {
    id: generateId('tab'),
    name: 'Workspace 1',
    color: '#1158c7',
    soundProfile: null,
    isPinned: false,
    groupId: null,
    layout: '2x2',
    panels: createDefaultPanels('2x2'),
    linkGroups: createDefaultLinkGroups(),
    stickyPanels: [],
    isActive: true,
    lastActivityAt: new Date().toISOString(),
    criticalCount: 0,
    highCount: 0,
  };
}

export interface TerminalStore {
  // Layout
  layout: LayoutMode;
  panels: PanelState[];
  activePanelId: number;
  soloPanel: number | null;
  preSoloLayout: LayoutMode | null;

  // Workspace tabs
  workspaceTabs: WorkspaceTabState[];
  activeTabId: string;
  tabGroups: TabGroup[];

  // Link groups
  linkGroups: LinkGroup[];

  // Workspaces
  workspaces: never[];
  currentWorkspaceId: string | null;

  // Replay
  globalReplayState: ReplayState | null;

  // Density
  globalDensity: DensityMode;

  // UI state
  isSidebarCollapsed: boolean;
  isPickerOpen: boolean;
  pickerTargetPanelId: number | null;
  isCommandBarFocused: boolean;

  // Registry
  registry: ModuleRegistry;

  // Command history
  commandHistory: string[];
  commandHistoryCursor: number;

  // Floating panels
  floatingPanelIds: number[];

  // Layout history (undo/redo)
  layoutHistory: LayoutSnapshot[];
  layoutHistoryIndex: number;

  // Keyboard layer
  keyboardLayer: 'window' | 'panel' | 'input';
  setKeyboardLayer: (layer: 'window' | 'panel' | 'input') => void;

  // Window management
  panelWindows: PanelWindowState[];
  nextZIndex: number;
  focusedPanelWindowId: string | null;
  activeLayout: LayoutMode | 'free';

  // Window actions
  createPanelWindowAction: (moduleId: string, position?: { x: number; y: number }) => string;
  closePanelWindow: (windowId: string) => void;
  movePanelWindow: (windowId: string, position: { x: number; y: number }) => void;
  resizePanelWindow: (windowId: string, size: { width: number; height: number }) => void;
  bringToFront: (windowId: string) => void;
  minimizePanelWindow: (windowId: string) => void;
  maximizePanelWindow: (windowId: string) => void;
  restorePanelWindow: (windowId: string) => void;
  focusPanelWindow: (windowId: string | null) => void;
  tileDropPanels: (sourceWindowId: string, targetWindowId: string, zone: 'left' | 'right' | 'top' | 'bottom') => void;
  applyLayoutToWindows: (mode: LayoutMode, workspaceWidth: number, workspaceHeight: number) => void;

  // Actions — Floating panels
  detachPanel: (panelId: number) => void;
  dockPanel: (panelId: number) => void;

  // Actions — Layout
  setLayout: (layout: LayoutMode) => void;
  setActivePanel: (id: number) => void;
  loadModule: (panelId: number, moduleId: string, params: Record<string, string>) => void;
  closePanel: (panelId: number) => void;
  swapPanels: (id1: number, id2: number) => void;
  clearPanel: (panelId: number) => void;
  focusNextPanel: (direction: 'left' | 'right' | 'up' | 'down') => void;

  // Actions — Solo
  enterSoloMode: (panelId: number) => void;
  exitSoloMode: () => void;

  // Actions — Linking
  linkPanel: (panelId: number, groupId: LinkGroupId) => void;
  unlinkPanel: (panelId: number) => void;
  setLinkGroupContext: (groupId: LinkGroupId, value: string) => void;

  // Actions — Workspace
  loadWorkspace: (workspaceId: string) => void;
  saveWorkspace: (name: string) => void;

  // Actions — Tabs
  createTab: (source: 'blank' | 'workspace' | 'desk', id?: string) => void;
  closeTab: (tabId: string) => void;
  switchTab: (tabId: string) => void;
  pinTab: (tabId: string) => void;
  renameTab: (tabId: string, name: string) => void;
  setTabColor: (tabId: string, color: string) => void;
  setTabSoundProfile: (tabId: string, profile: TabSoundProfile | null) => void;
  createTabGroup: (name: string, tabIds: string[]) => void;
  collapseTabGroup: (groupId: string) => void;

  // Actions — Panel features
  setPanelBadge: (panelId: number, badge: PanelBadge) => void;
  toggleStickyPanel: (panelId: number) => void;
  setDensity: (density: DensityMode) => void;
  setReplayState: (panelId: number, state: ReplayState) => void;
  lockPanel: (panelId: number) => void;
  unlockPanel: (panelId: number) => void;
  minimizePanel: (panelId: number) => void;
  expandPanel: (panelId: number) => void;
  clonePanel: (panelId: number) => void;
  createSnapshot: (panelId: number) => void;
  navigatePanelHistory: (panelId: number, direction: 'back' | 'forward') => void;
  setConditionalFormat: (panelId: number, rules: ConditionalFormatRule[]) => void;
  setFormula: (panelId: number, expression: string | null) => void;

  // Actions — UI
  openPicker: (panelId: number) => void;
  closePicker: () => void;
  toggleSidebar: () => void;

  // Actions — Command
  pushCommandHistory: (cmd: string) => void;
  navigateHistory: (direction: 'up' | 'down') => string;
  executeCommand: (command: string) => void;

  // Actions — Layout undo/redo
  undoLayout: () => void;
  redoLayout: () => void;
}

function pushLayoutSnapshot(state: TerminalStore, description: string): Partial<TerminalStore> {
  const snapshot: LayoutSnapshot = {
    layout: state.layout,
    panels: JSON.parse(JSON.stringify(state.panels)) as PanelState[],
    timestamp: new Date().toISOString(),
    description,
  };
  const history = state.layoutHistory.slice(0, state.layoutHistoryIndex + 1);
  history.push(snapshot);
  if (history.length > MAX_LAYOUT_HISTORY) history.shift();
  return {
    layoutHistory: history,
    layoutHistoryIndex: history.length - 1,
  };
}

export const useTerminalStore = create<TerminalStore>()(
  subscribeWithSelector((set, get) => {
    const defaultTab = createDefaultTab();

    return {
      // Initial state
      layout: '2x2',
      panels: defaultTab.panels,
      activePanelId: 1,
      soloPanel: null,
      preSoloLayout: null,

      workspaceTabs: [defaultTab],
      activeTabId: defaultTab.id,
      tabGroups: [],

      linkGroups: createDefaultLinkGroups(),

      workspaces: [],
      currentWorkspaceId: null,

      globalReplayState: null,
      globalDensity: 'normal',

      isSidebarCollapsed: true,
      isPickerOpen: false,
      pickerTargetPanelId: null,
      isCommandBarFocused: false,

      registry: {},

      commandHistory: [],
      commandHistoryCursor: -1,

      floatingPanelIds: [],

      layoutHistory: [],
      layoutHistoryIndex: -1,

      keyboardLayer: 'window' as const,

      panelWindows: [],
      nextZIndex: 1,
      focusedPanelWindowId: null,
      activeLayout: 'free' as LayoutMode | 'free',

      // --- Layout actions ---

      setLayout: (layout) => set((state) => {
        const currentCount = LAYOUT_CONFIGS[state.layout].panelCount;
        const newCount = LAYOUT_CONFIGS[layout].panelCount;
        let panels = [...state.panels];

        if (newCount > currentCount) {
          for (let i = currentCount + 1; i <= newCount; i++) {
            panels.push(createEmptyPanel(i));
          }
        } else if (newCount < currentCount) {
          panels = panels.slice(0, newCount);
        }

        return {
          layout,
          panels,
          ...pushLayoutSnapshot(state, `Layout: ${state.layout} → ${layout}`),
        };
      }),

      setActivePanel: (id) => set((state) => ({
        activePanelId: id,
        panels: state.panels.map((p) => ({ ...p, isActive: p.id === id })),
      })),

      loadModule: (panelId, moduleId, params) => set((state) => {
        const panels = state.panels.map((p) => {
          if (p.id !== panelId) return p;
          const historyEntry = { moduleId, params, timestamp: new Date().toISOString() };
          const historyStack = [...p.historyStack.slice(0, p.historyIndex + 1), historyEntry].slice(-20);
          return {
            ...p,
            moduleId,
            params,
            historyStack,
            historyIndex: historyStack.length - 1,
          };
        });
        return { panels };
      }),

      closePanel: (panelId) => set((state) => ({
        panels: state.panels.map((p) =>
          p.id === panelId ? createEmptyPanel(p.id) : p
        ),
        ...pushLayoutSnapshot(state, `Close panel ${panelId}`),
      })),

      swapPanels: (id1, id2) => set((state) => {
        const panels = state.panels.map((p) => {
          if (p.id === id1) return { ...state.panels.find((pp) => pp.id === id2)!, id: id1 as PanelState['id'] };
          if (p.id === id2) return { ...state.panels.find((pp) => pp.id === id1)!, id: id2 as PanelState['id'] };
          return p;
        });
        return {
          panels,
          ...pushLayoutSnapshot(state, `Swap panel ${id1} ↔ ${id2}`),
        };
      }),

      clearPanel: (panelId) => set((state) => ({
        panels: state.panels.map((p) =>
          p.id === panelId ? createEmptyPanel(p.id) : p
        ),
      })),

      focusNextPanel: (direction) => set((state) => {
        const { cols } = LAYOUT_CONFIGS[state.layout];
        const currentIdx = state.panels.findIndex((p) => p.id === state.activePanelId);
        if (currentIdx === -1) return {};
        const row = Math.floor(currentIdx / cols);
        const col = currentIdx % cols;
        let nextRow = row;
        let nextCol = col;
        switch (direction) {
          case 'left': nextCol = Math.max(0, col - 1); break;
          case 'right': nextCol = Math.min(cols - 1, col + 1); break;
          case 'up': nextRow = Math.max(0, row - 1); break;
          case 'down': nextRow = row + 1; break;
        }
        const nextIdx = nextRow * cols + nextCol;
        const nextPanel = state.panels[nextIdx];
        if (nextIdx >= 0 && nextPanel) {
          const nextId = nextPanel.id;
          return {
            activePanelId: nextId,
            panels: state.panels.map((p) => ({ ...p, isActive: p.id === nextId })),
          };
        }
        return {};
      }),

      detachPanel: (panelId) => set((state) => ({
        floatingPanelIds: [...state.floatingPanelIds, panelId],
        panels: state.panels.map((p) => p.id === panelId ? { ...p, isDetached: true } : p),
      })),

      dockPanel: (panelId) => set((state) => ({
        floatingPanelIds: state.floatingPanelIds.filter((id) => id !== panelId),
        panels: state.panels.map((p) => p.id === panelId ? { ...p, isDetached: false } : p),
      })),

      // --- Solo ---

      enterSoloMode: (panelId) => set((state) => ({
        soloPanel: panelId,
        preSoloLayout: state.layout,
        panels: state.panels.map((p) => ({
          ...p,
          isMaximized: p.id === panelId,
          isActive: p.id === panelId,
        })),
        activePanelId: panelId,
        ...pushLayoutSnapshot(state, `Solo: panel ${panelId}`),
      })),

      exitSoloMode: () => set((state) => ({
        soloPanel: null,
        preSoloLayout: null,
        panels: state.panels.map((p) => ({
          ...p,
          isMaximized: false,
        })),
        ...pushLayoutSnapshot(state, 'Exit solo'),
      })),

      // --- Linking ---

      linkPanel: (panelId, groupId) => set((state) => ({
        linkGroups: state.linkGroups.map((g) => {
          if (g.id !== groupId) return g;
          const isFirst = g.anchorPanelId === null;
          return {
            ...g,
            isActive: true,
            anchorPanelId: isFirst ? panelId : g.anchorPanelId,
            linkedPanelIds: isFirst ? [] : [...new Set([...g.linkedPanelIds, panelId])],
          };
        }),
        panels: state.panels.map((p) =>
          p.id === panelId ? { ...p, linkGroupId: groupId } : p
        ),
      })),

      unlinkPanel: (panelId) => set((state) => {
        const panel = state.panels.find((p) => p.id === panelId);
        if (!panel?.linkGroupId) return {};
        const groupId = panel.linkGroupId;
        return {
          linkGroups: state.linkGroups.map((g) => {
            if (g.id !== groupId) return g;
            const linkedPanelIds = g.linkedPanelIds.filter((id) => id !== panelId);
            const anchorPanelId = g.anchorPanelId === panelId
              ? (linkedPanelIds[0] ?? null)
              : g.anchorPanelId;
            return {
              ...g,
              anchorPanelId,
              linkedPanelIds: anchorPanelId === linkedPanelIds[0]
                ? linkedPanelIds.slice(1)
                : linkedPanelIds,
              isActive: anchorPanelId !== null,
            };
          }),
          panels: state.panels.map((p) =>
            p.id === panelId ? { ...p, linkGroupId: null, linkedTo: null, contextAnchor: null } : p
          ),
        };
      }),

      setLinkGroupContext: (groupId, value) => set((state) => ({
        linkGroups: state.linkGroups.map((g) =>
          g.id === groupId ? { ...g, contextValue: value } : g
        ),
      })),

      // --- Workspace ---

      loadWorkspace: (_workspaceId) => {
        // Will be implemented with API integration
      },

      saveWorkspace: (_name) => {
        // Will be implemented with API integration
      },

      // --- Tabs ---

      createTab: (source, _id) => set((state) => {
        const newTab: WorkspaceTabState = {
          ...createDefaultTab(),
          name: source === 'blank' ? `Workspace ${state.workspaceTabs.length + 1}` : 'New Tab',
        };
        return {
          workspaceTabs: [...state.workspaceTabs.map((t) => ({ ...t, isActive: false })), newTab],
          activeTabId: newTab.id,
          layout: newTab.layout,
          panels: newTab.panels,
          linkGroups: newTab.linkGroups,
        };
      }),

      closeTab: (tabId) => set((state) => {
        if (state.workspaceTabs.length <= 1) return {};
        const tabs = state.workspaceTabs.filter((t) => t.id !== tabId);
        const wasActive = state.activeTabId === tabId;
        if (wasActive) {
          const activeTab = tabs[tabs.length - 1];
          if (!activeTab) return {};
          return {
            workspaceTabs: tabs.map((t) => t.id === activeTab.id ? { ...t, isActive: true } : t),
            activeTabId: activeTab.id,
            layout: activeTab.layout,
            panels: activeTab.panels,
            linkGroups: activeTab.linkGroups,
          };
        }
        return { workspaceTabs: tabs };
      }),

      switchTab: (tabId) => set((state) => {
        const currentTab = state.workspaceTabs.find((t) => t.id === state.activeTabId);
        const targetTab = state.workspaceTabs.find((t) => t.id === tabId);
        if (!currentTab || !targetTab) return {};

        return {
          workspaceTabs: state.workspaceTabs.map((t) => {
            if (t.id === state.activeTabId) {
              return { ...t, isActive: false, layout: state.layout, panels: state.panels, linkGroups: state.linkGroups };
            }
            if (t.id === tabId) {
              return { ...t, isActive: true };
            }
            return t;
          }),
          activeTabId: tabId,
          layout: targetTab.layout,
          panels: targetTab.panels,
          linkGroups: targetTab.linkGroups,
        };
      }),

      pinTab: (tabId) => set((state) => ({
        workspaceTabs: state.workspaceTabs.map((t) =>
          t.id === tabId ? { ...t, isPinned: !t.isPinned } : t
        ),
      })),

      renameTab: (tabId, name) => set((state) => ({
        workspaceTabs: state.workspaceTabs.map((t) =>
          t.id === tabId ? { ...t, name: name.slice(0, 20) } : t
        ),
      })),

      setTabColor: (tabId, color) => set((state) => ({
        workspaceTabs: state.workspaceTabs.map((t) =>
          t.id === tabId ? { ...t, color } : t
        ),
      })),

      setTabSoundProfile: (tabId, profile) => set((state) => ({
        workspaceTabs: state.workspaceTabs.map((t) =>
          t.id === tabId ? { ...t, soundProfile: profile } : t
        ),
      })),

      createTabGroup: (name, tabIds) => set((state) => {
        const group: TabGroup = {
          id: generateId('tg'),
          name: name.slice(0, 15),
          color: '#1158c7',
          tabIds,
          isCollapsed: false,
        };
        return {
          tabGroups: [...state.tabGroups, group],
          workspaceTabs: state.workspaceTabs.map((t) =>
            tabIds.includes(t.id) ? { ...t, groupId: group.id } : t
          ),
        };
      }),

      collapseTabGroup: (groupId) => set((state) => ({
        tabGroups: state.tabGroups.map((g) =>
          g.id === groupId ? { ...g, isCollapsed: !g.isCollapsed } : g
        ),
      })),

      // --- Panel features ---

      setPanelBadge: (panelId, badge) => set((state) => ({
        panels: state.panels.map((p) =>
          p.id === panelId ? { ...p, badges: [...p.badges.filter((b) => b.type !== badge.type), badge] } : p
        ),
      })),

      toggleStickyPanel: (panelId) => set((state) => ({
        panels: state.panels.map((p) =>
          p.id === panelId ? { ...p, stickyModule: !p.stickyModule } : p
        ),
      })),

      setDensity: (density) => set({ globalDensity: density }),

      setReplayState: (panelId, replayState) => set((state) => ({
        panels: state.panels.map((p) =>
          p.id === panelId ? { ...p, replayState } : p
        ),
      })),

      lockPanel: (panelId) => set((state) => ({
        panels: state.panels.map((p) =>
          p.id === panelId ? { ...p, isLocked: true } : p
        ),
      })),

      unlockPanel: (panelId) => set((state) => ({
        panels: state.panels.map((p) =>
          p.id === panelId ? { ...p, isLocked: false } : p
        ),
      })),

      minimizePanel: (panelId) => set((state) => ({
        panels: state.panels.map((p) =>
          p.id === panelId ? { ...p, isMinimized: true } : p
        ),
        ...pushLayoutSnapshot(state, `Minimize panel ${panelId}`),
      })),

      expandPanel: (panelId) => set((state) => ({
        panels: state.panels.map((p) =>
          p.id === panelId ? { ...p, isMinimized: false } : p
        ),
        ...pushLayoutSnapshot(state, `Expand panel ${panelId}`),
      })),

      clonePanel: (panelId) => set((state) => {
        const source = state.panels.find((p) => p.id === panelId);
        if (!source) return {};
        const emptySlot = state.panels.find((p) => p.moduleId === null);
        if (!emptySlot) return {};
        return {
          panels: state.panels.map((p) => {
            if (p.id !== emptySlot.id) return p;
            return {
              ...createEmptyPanel(p.id),
              moduleId: source.moduleId,
              params: { ...source.params },
              linkGroupId: source.linkGroupId,
              density: source.density,
            };
          }),
        };
      }),

      createSnapshot: (panelId) => set((state) => ({
        panels: state.panels.map((p) => {
          if (p.id !== panelId) return p;
          const snapshot = {
            id: generateId('snap'),
            timestamp: new Date().toISOString(),
            data: { params: p.params },
            label: `Snapshot @ ${new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`,
          };
          const snapshots = [...p.snapshots, snapshot].slice(-3);
          return { ...p, snapshots, activeSnapshotId: snapshot.id };
        }),
      })),

      navigatePanelHistory: (panelId, direction) => set((state) => ({
        panels: state.panels.map((p) => {
          if (p.id !== panelId) return p;
          const newIndex = direction === 'back'
            ? Math.max(0, p.historyIndex - 1)
            : Math.min(p.historyStack.length - 1, p.historyIndex + 1);
          if (newIndex === p.historyIndex) return p;
          const entry = p.historyStack[newIndex];
          if (!entry) return p;
          return { ...p, historyIndex: newIndex, moduleId: entry.moduleId, params: entry.params };
        }),
      })),

      setConditionalFormat: (panelId, rules) => set((state) => ({
        panels: state.panels.map((p) =>
          p.id === panelId ? { ...p, conditionalFormatRules: rules.slice(0, 10) } : p
        ),
      })),

      setFormula: (panelId, expression) => set((state) => ({
        panels: state.panels.map((p) =>
          p.id === panelId ? { ...p, formulaBarExpression: expression } : p
        ),
      })),

      // --- UI ---

      openPicker: (panelId) => set({ isPickerOpen: true, pickerTargetPanelId: panelId }),
      closePicker: () => set({ isPickerOpen: false, pickerTargetPanelId: null }),
      toggleSidebar: () => set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),

      // --- Command ---

      pushCommandHistory: (cmd) => set((state) => {
        const history = [cmd, ...state.commandHistory.filter((c) => c !== cmd)].slice(0, MAX_COMMAND_HISTORY);
        return { commandHistory: history, commandHistoryCursor: -1 };
      }),

      navigateHistory: (direction) => {
        const state = get();
        const newCursor = direction === 'up'
          ? Math.min(state.commandHistoryCursor + 1, state.commandHistory.length - 1)
          : Math.max(state.commandHistoryCursor - 1, -1);
        set({ commandHistoryCursor: newCursor });
        return newCursor >= 0 ? (state.commandHistory[newCursor] ?? '') : '';
      },

      executeCommand: (command) => {
        const state = get();
        const parts = command.trim().split(/\s+/);
        const firstPart = parts[0];
        if (parts.length === 0 || !firstPart) return;

        state.pushCommandHistory(command);

        const panelMatch = firstPart.match(/^p(\d)$/);
        let targetPanelId = state.activePanelId;
        let cmdParts = parts;

        if (panelMatch) {
          targetPanelId = parseInt(panelMatch[1] ?? '1', 10);
          cmdParts = parts.slice(1);
        }

        const firstCmd = cmdParts[0];
        if (cmdParts.length === 0 || !firstCmd) return;

        const cmd = firstCmd.toLowerCase();
        const arg = cmdParts.slice(1).join(' ');

        // Check module commands
        const moduleEntry = Object.values(state.registry).find((m) =>
          m.commands.includes(cmd)
        );
        if (moduleEntry) {
          state.loadModule(targetPanelId, moduleEntry.id, arg ? { case_id: arg } : {});
          return;
        }

        // Built-in commands
        if (cmd === 'layout' && arg) {
          const mode = arg as LayoutMode;
          if (LAYOUT_CONFIGS[mode]) {
            state.setLayout(mode);
          }
        }
      },

      // --- Undo/Redo ---

      undoLayout: () => set((state) => {
        if (state.layoutHistoryIndex <= 0) return {};
        const prevIndex = state.layoutHistoryIndex - 1;
        const snapshot = state.layoutHistory[prevIndex];
        if (!snapshot) return {};
        return {
          layoutHistoryIndex: prevIndex,
          layout: snapshot.layout,
          panels: snapshot.panels,
        };
      }),

      redoLayout: () => set((state) => {
        if (state.layoutHistoryIndex >= state.layoutHistory.length - 1) return {};
        const nextIndex = state.layoutHistoryIndex + 1;
        const snapshot = state.layoutHistory[nextIndex];
        if (!snapshot) return {};
        return {
          layoutHistoryIndex: nextIndex,
          layout: snapshot.layout,
          panels: snapshot.panels,
        };
      }),

      // --- Keyboard layer ---
      setKeyboardLayer: (keyboardLayer) => set({ keyboardLayer }),

      // --- Window management ---

      createPanelWindowAction: (moduleId, position) => {
        const state = get();
        const maxId = state.panels.reduce((max, p) => Math.max(max, p.id), 0);
        const newPanelId = maxId + 1;
        const newPanel = createEmptyPanel(newPanelId);
        const pos = position ?? { x: 100 + state.panelWindows.length * 30, y: 100 + state.panelWindows.length * 30 };
        const win = createPanelWindow(newPanelId, pos, { width: 500, height: 400 }, state.nextZIndex);

        set({
          panels: [...state.panels, { ...newPanel, moduleId }],
          panelWindows: [...state.panelWindows, win],
          nextZIndex: state.nextZIndex + 1,
          focusedPanelWindowId: win.id,
        });
        return win.id;
      },

      closePanelWindow: (windowId) => set((state) => {
        const win = state.panelWindows.find((w) => w.id === windowId);
        if (win) pushUndo({ type: 'close', windowId, before: { ...win }, after: {}, timestamp: Date.now() });
        return { panelWindows: state.panelWindows.filter((w) => w.id !== windowId) };
      }),

      movePanelWindow: (windowId, position) => set((state) => {
        const win = state.panelWindows.find((w) => w.id === windowId);
        if (win) pushUndo({ type: 'move', windowId, before: { position: { ...win.position } }, after: { position: { ...position } }, timestamp: Date.now() });
        return {
          panelWindows: state.panelWindows.map((w) =>
            w.id === windowId ? { ...w, position, isDocked: false, dockCell: null } : w
          ),
        };
      }),

      resizePanelWindow: (windowId, size) => set((state) => {
        const win = state.panelWindows.find((w) => w.id === windowId);
        if (win) pushUndo({ type: 'resize', windowId, before: { size: { ...win.size } }, after: { size: { ...size } }, timestamp: Date.now() });
        return {
          panelWindows: state.panelWindows.map((w) =>
            w.id === windowId ? { ...w, size: { width: Math.max(w.minSize.width, size.width), height: Math.max(w.minSize.height, size.height) } } : w
          ),
        };
      }),

      bringToFront: (windowId) => set((state) => {
        let nextZ = state.nextZIndex;

        // Compact z-indexes when they get too high (prevents CSS overflow)
        if (nextZ > 10000) {
          const sorted = [...state.panelWindows].sort((a, b) => a.zIndex - b.zIndex);
          const compacted = sorted.map((w, i) => ({ ...w, zIndex: i + 1 }));
          const target = compacted.find((w) => w.id === windowId);
          if (target) target.zIndex = compacted.length + 1;
          return { panelWindows: compacted, nextZIndex: compacted.length + 2 };
        }

        return {
          panelWindows: state.panelWindows.map((w) =>
            w.id === windowId ? { ...w, zIndex: nextZ } : w
          ),
          nextZIndex: nextZ + 1,
        };
      }),

      minimizePanelWindow: (windowId) => set((state) => ({
        panelWindows: state.panelWindows.map((w) =>
          w.id === windowId ? { ...w, isMinimized: true } : w
        ),
      })),

      maximizePanelWindow: (windowId) => set((state) => ({
        panelWindows: state.panelWindows.map((w) =>
          w.id === windowId ? { ...w, isMaximized: true, preMaximizeState: { position: w.position, size: w.size } } : w
        ),
      })),

      restorePanelWindow: (windowId) => set((state) => ({
        panelWindows: state.panelWindows.map((w) => {
          if (w.id !== windowId) return w;
          if (w.isMaximized && w.preMaximizeState) {
            return { ...w, isMaximized: false, position: w.preMaximizeState.position, size: w.preMaximizeState.size, preMaximizeState: null };
          }
          if (w.isMinimized) {
            return { ...w, isMinimized: false };
          }
          return w;
        }),
      })),

      focusPanelWindow: (windowId) => set({ focusedPanelWindowId: windowId }),

      tileDropPanels: (sourceWindowId, targetWindowId, zone) => set((state) => {
        const source = state.panelWindows.find((w) => w.id === sourceWindowId);
        const target = state.panelWindows.find((w) => w.id === targetWindowId);
        if (!source || !target) return {};

        const halfW = Math.round(target.size.width / 2);
        const halfH = Math.round(target.size.height / 2);

        let sourcePos: { x: number; y: number };
        let sourceSize: { width: number; height: number };
        let targetPos: { x: number; y: number };
        let targetSize: { width: number; height: number };

        if (zone === 'left') {
          sourcePos = { x: target.position.x, y: target.position.y };
          sourceSize = { width: halfW, height: target.size.height };
          targetPos = { x: target.position.x + halfW, y: target.position.y };
          targetSize = { width: target.size.width - halfW, height: target.size.height };
        } else if (zone === 'right') {
          sourcePos = { x: target.position.x + target.size.width - halfW, y: target.position.y };
          sourceSize = { width: halfW, height: target.size.height };
          targetPos = { ...target.position };
          targetSize = { width: target.size.width - halfW, height: target.size.height };
        } else if (zone === 'top') {
          sourcePos = { x: target.position.x, y: target.position.y };
          sourceSize = { width: target.size.width, height: halfH };
          targetPos = { x: target.position.x, y: target.position.y + halfH };
          targetSize = { width: target.size.width, height: target.size.height - halfH };
        } else {
          sourcePos = { x: target.position.x, y: target.position.y + target.size.height - halfH };
          sourceSize = { width: target.size.width, height: halfH };
          targetPos = { ...target.position };
          targetSize = { width: target.size.width, height: target.size.height - halfH };
        }

        return {
          panelWindows: state.panelWindows.map((w) => {
            if (w.id === sourceWindowId) return { ...w, position: sourcePos, size: sourceSize, isDocked: true };
            if (w.id === targetWindowId) return { ...w, position: targetPos, size: targetSize, isDocked: true };
            return w;
          }),
        };
      }),

      applyLayoutToWindows: (mode, workspaceWidth, workspaceHeight) => set((state) => {
        const cells = calculateGridPositions(mode, workspaceWidth, workspaceHeight);

        // Only assign VISIBLE (non-minimized) panels to grid cells
        const visible = state.panelWindows.filter((w) => !w.isMinimized);
        const hidden = state.panelWindows.filter((w) => w.isMinimized);

        let cellIdx = 0;
        const updatedVisible = visible.map((w) => {
          const cell = cells[cellIdx];
          if (cell) {
            cellIdx++;
            return { ...w, position: cell.position, size: cell.size, isDocked: true, dockCell: { row: cell.row, col: cell.col }, isMinimized: false };
          }
          // More visible panels than cells — minimize the extras
          return { ...w, isMinimized: true, isDocked: false, dockCell: null };
        });

        // Hidden panels stay hidden
        return { panelWindows: [...updatedVisible, ...hidden], activeLayout: mode, layout: mode };
      }),
    };
  })
);

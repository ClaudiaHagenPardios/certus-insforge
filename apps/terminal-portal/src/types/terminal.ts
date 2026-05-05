// Terminal Window System — Core Types
// Spec: TERMINAL_WINDOW_SYSTEM_PART1 §5, PART2 §6

export type LayoutMode = '1x1' | '1x2' | '2x1' | '2x2' | '3x1' | '1x3' | '2x3' | '3x2';

export type LinkGroupId = 'A' | 'B' | 'C' | 'D';

export type DataState = 'fresh' | 'stale' | 'very_stale' | 'unavailable';

export type BadgeSeverity = 'breaking' | 'pressure' | 'movement' | 'stale' | 'ready';

export type DensityMode = 'compact' | 'normal' | 'comfortable';

export type TabSoundProfile = 'FLOOR' | 'CRITICAL' | 'SILENT' | 'FOCUS';

export interface PanelBadge {
  type: 'count' | 'status' | 'alert' | 'progress';
  value: string | number;
  variant: 'default' | 'info' | 'warning' | 'critical';
  tooltip: string;
}

export interface PanelSnapshot {
  id: string;
  timestamp: string;
  data: Record<string, unknown>;
  label: string;
}

export interface PanelHistoryEntry {
  moduleId: string;
  params: Record<string, string>;
  timestamp: string;
}

export interface ConditionalFormatRule {
  id: string;
  field: string;
  operator: 'lt' | 'lte' | 'gt' | 'gte' | 'eq' | 'neq' | 'contains';
  threshold: string | number;
  color: string;
  style: 'bold' | 'italic' | 'underline' | 'blink' | 'pulse' | 'highlight';
  isEnabled: boolean;
}

export interface ReplayState {
  mode: 'live' | 'since_open' | 'last_1h' | 'last_24h' | 'yesterday' | 'last_handover' | 'custom';
  from: string | null;
  to: string | null;
  speed: 1 | 2 | 5 | 10;
  label: string;
}

export interface PanelTabState {
  moduleId: string;
  params: Record<string, string>;
  scrollPosition: number;
  badges: PanelBadge[];
}

export interface PanelState {
  id: number;
  moduleId: string | null;
  params: Record<string, string>;
  isActive: boolean;
  isMaximized: boolean;
  scrollPosition: number;
  linkedTo: number | null;
  contextAnchor: string | null;
  linkGroupId: LinkGroupId | null;
  stickyModule: boolean;
  badges: PanelBadge[];
  replayState: ReplayState | null;
  density: DensityMode;
  alertRules: string[];
  isLocked: boolean;
  isMinimized: boolean;
  tabs: PanelTabState[];
  activeTabIndex: number;
  isDetached: boolean;
  floatingWindowId: string | null;
  customName: string | null;
  customAccentColor: string | null;
  snapshots: PanelSnapshot[];
  activeSnapshotId: string | null;
  historyStack: PanelHistoryEntry[];
  historyIndex: number;
  conditionalFormatRules: ConditionalFormatRule[];
  formulaBarExpression: string | null;
  formulaBarVisible: boolean;
}

export interface LinkGroup {
  id: LinkGroupId;
  label: string;
  contextType: string;
  contextValue: string | null;
  colour: string;
  anchorPanelId: number | null;
  linkedPanelIds: number[];
  isActive: boolean;
}

export interface WorkspaceTabState {
  id: string;
  name: string;
  color: string;
  soundProfile: TabSoundProfile | null;
  isPinned: boolean;
  groupId: string | null;
  layout: LayoutMode;
  panels: PanelState[];
  linkGroups: LinkGroup[];
  stickyPanels: number[];
  isActive: boolean;
  lastActivityAt: string;
  criticalCount: number;
  highCount: number;
}

export interface TabGroup {
  id: string;
  name: string;
  color: string;
  tabIds: string[];
  isCollapsed: boolean;
}

export interface WorkspaceV4 {
  id: string;
  name: string;
  description: string;
  layout: LayoutMode;
  panels: PanelState[];
  linkGroups: LinkGroup[];
  stickyPanels: number[];
  tabColor: string;
  tabName: string;
  tabSoundProfile: TabSoundProfile | null;
  tabPinned: boolean;
  tabGroupId: string | null;
  scope: 'private' | 'shared' | 'team';
  createdBy: string;
  createdAt: string;
  updatedAt: string;
  version: number;
  isBuiltIn: boolean;
}

export interface LayoutSnapshot {
  layout: LayoutMode;
  panels: PanelState[];
  timestamp: string;
  description: string;
}

export const LAYOUT_CONFIGS: Record<LayoutMode, { rows: number; cols: number; panelCount: number; template: string }> = {
  '1x1': { rows: 1, cols: 1, panelCount: 1, template: '1fr / 1fr' },
  '1x2': { rows: 1, cols: 2, panelCount: 2, template: '1fr / 1fr 1fr' },
  '2x1': { rows: 2, cols: 1, panelCount: 2, template: '1fr 1fr / 1fr' },
  '2x2': { rows: 2, cols: 2, panelCount: 4, template: '1fr 1fr / 1fr 1fr' },
  '3x1': { rows: 3, cols: 1, panelCount: 3, template: '1fr 1fr 1fr / 1fr' },
  '1x3': { rows: 1, cols: 3, panelCount: 3, template: '1fr / 1fr 1fr 1fr' },
  '2x3': { rows: 2, cols: 3, panelCount: 6, template: '1fr 1fr / 1fr 1fr 1fr' },
  '3x2': { rows: 3, cols: 2, panelCount: 6, template: '1fr 1fr 1fr / 1fr 1fr' },
};

export const LINK_GROUP_COLORS: Record<LinkGroupId, string> = {
  A: '#1158c7',
  B: '#3fb950',
  C: '#d29922',
  D: '#a371f7',
};

export const BADGE_SEVERITY_COLORS: Record<BadgeSeverity, string> = {
  breaking: '#f85149',
  pressure: '#d29922',
  movement: '#1158c7',
  stale: '#8b949e',
  ready: '#3fb950',
};

export function createEmptyPanel(id: number): PanelState {
  return {
    id,
    moduleId: null,
    params: {},
    isActive: id === 1,
    isMaximized: false,
    scrollPosition: 0,
    linkedTo: null,
    contextAnchor: null,
    linkGroupId: null,
    stickyModule: false,
    badges: [],
    replayState: null,
    density: 'normal',
    alertRules: [],
    isLocked: false,
    isMinimized: false,
    tabs: [],
    activeTabIndex: 0,
    isDetached: false,
    floatingWindowId: null,
    customName: null,
    customAccentColor: null,
    snapshots: [],
    activeSnapshotId: null,
    historyStack: [],
    historyIndex: -1,
    conditionalFormatRules: [],
    formulaBarExpression: null,
    formulaBarVisible: false,
  };
}

export const SNAP_POINTS = [25, 33.33, 50, 66.67, 75];

export function snapToNearest(value: number): number {
  let closest = value;
  let minDist = Infinity;
  for (const snap of SNAP_POINTS) {
    const dist = Math.abs(value - snap);
    if (dist < minDist && dist < 5) {
      minDist = dist;
      closest = snap;
    }
  }
  return closest;
}

export function createDefaultPanels(layout: LayoutMode): PanelState[] {
  const count = LAYOUT_CONFIGS[layout].panelCount;
  return Array.from({ length: count }, (_, i) =>
    createEmptyPanel(i + 1)
  );
}


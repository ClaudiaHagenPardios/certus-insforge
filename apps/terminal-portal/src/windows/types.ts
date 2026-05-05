// src/windows/types.ts — Free Window System types
// Spec: TERMINAL_WINDOW_SYSTEM_V5_CONCEPT §1-6

import type { LayoutMode } from '../types/terminal';

export interface PanelWindowState {
  id: string;                              // 'pw_xxx'
  panelId: number;                         // FK to PanelState.id
  position: { x: number; y: number };
  size: { width: number; height: number };
  zIndex: number;
  isMinimized: boolean;
  isMaximized: boolean;
  preMaximizeState: {
    position: { x: number; y: number };
    size: { width: number; height: number };
  } | null;
  isDocked: boolean;
  dockCell: { row: number; col: number } | null;
  isDetached: boolean;
  electronWindowId: string | null;
  minSize: { width: number; height: number };
}

export interface WorkspaceWindowState {
  panels: PanelWindowState[];
  activeLayout: LayoutMode | 'free';
  nextZIndex: number;
  focusedPanelWindowId: string | null;
}

export type SnapEdge = 'left' | 'right' | 'top' | 'bottom'
  | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface UndoEntry {
  type: 'move' | 'resize' | 'close' | 'maximize' | 'minimize' | 'layout' | 'module-change';
  windowId: string;
  before: Partial<PanelWindowState>;
  after: Partial<PanelWindowState>;
  timestamp: number;
}

// Interaction lock — prevents concurrent drag + resize
let _interactionLock: 'idle' | 'dragging' | 'resizing' = 'idle';
let _lockTimeout: ReturnType<typeof setTimeout> | null = null;
export function acquireInteractionLock(type: 'dragging' | 'resizing'): boolean {
  if (_interactionLock !== 'idle') return false;
  _interactionLock = type;
  // Safety timeout — auto-release after 5 seconds to prevent stuck locks
  _lockTimeout = setTimeout(() => { _interactionLock = 'idle'; _lockTimeout = null; }, 5000);
  return true;
}
export function releaseInteractionLock(): void {
  _interactionLock = 'idle';
  if (_lockTimeout) { clearTimeout(_lockTimeout); _lockTimeout = null; }
}
export function getInteractionLock(): string {
  return _interactionLock;
}

// Global safety: release lock on any mouseup if somehow stuck
if (typeof window !== 'undefined') {
  window.addEventListener('mouseup', () => {
    if (_interactionLock !== 'idle') {
      console.warn('[Terminal] Force-releasing stuck interaction lock:', _interactionLock);
      releaseInteractionLock();
    }
  }, { capture: true });
}

export function generateWindowId(): string {
  return `pw_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function createPanelWindow(
  panelId: number,
  position: { x: number; y: number },
  size: { width: number; height: number },
  zIndex: number,
): PanelWindowState {
  return {
    id: generateWindowId(),
    panelId,
    position,
    size,
    zIndex,
    isMinimized: false,
    isMaximized: false,
    preMaximizeState: null,
    isDocked: false,
    dockCell: null,
    isDetached: false,
    electronWindowId: null,
    minSize: { width: 300, height: 200 },
  };
}

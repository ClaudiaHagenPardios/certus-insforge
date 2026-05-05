// src/windows/snapEngine.ts — Edge snap detection + grid position calculator

import type { SnapEdge } from './types';
import type { LayoutMode } from '../types/terminal';
import { LAYOUT_CONFIGS } from '../types/terminal';

const EDGE_THRESHOLD = 20;  // px from workspace edge to trigger snap
const NEIGHBOR_THRESHOLD = 25;  // px to trigger magnetic neighbor snap

export interface SnapResult {
  edge: SnapEdge | 'grid';
  position: { x: number; y: number };
  size: { width: number; height: number };
}

export function detectEdgeSnap(
  cursorX: number,
  cursorY: number,
  workspaceWidth: number,
  workspaceHeight: number,
  activeLayout?: LayoutMode | 'free',
): SnapResult | null {
  const nearLeft = cursorX < EDGE_THRESHOLD;
  const nearRight = cursorX > workspaceWidth - EDGE_THRESHOLD;
  const nearTop = cursorY < EDGE_THRESHOLD;
  const nearBottom = cursorY > workspaceHeight - EDGE_THRESHOLD;

  // If an active grid layout exists, snap to the grid cell under the cursor
  if (activeLayout && activeLayout !== 'free') {
    const config = LAYOUT_CONFIGS[activeLayout];
    if (config) {
      const { rows, cols } = config;
      const cellW = workspaceWidth / cols;
      const cellH = workspaceHeight / rows;

      // Check if cursor is near any edge of the workspace
      if (nearLeft || nearRight || nearTop || nearBottom) {
        // Find which grid cell the cursor is in
        const col = Math.min(Math.floor(cursorX / cellW), cols - 1);
        const row = Math.min(Math.floor(cursorY / cellH), rows - 1);

        // Calculate exact cell boundaries (absorb rounding at edges)
        const x = Math.floor(col * workspaceWidth / cols);
        const y = Math.floor(row * workspaceHeight / rows);
        const w = Math.floor((col + 1) * workspaceWidth / cols) - x;
        const h = Math.floor((row + 1) * workspaceHeight / rows) - y;

        return { edge: 'grid', position: { x, y }, size: { width: w, height: h } };
      }
    }
  }

  // Fallback: simple half/quarter snap when no grid layout active
  const halfW = Math.round(workspaceWidth / 2);
  const halfH = Math.round(workspaceHeight / 2);

  // Corners first
  if (nearLeft && nearTop) return { edge: 'top-left', position: { x: 0, y: 0 }, size: { width: halfW, height: halfH } };
  if (nearRight && nearTop) return { edge: 'top-right', position: { x: halfW, y: 0 }, size: { width: halfW, height: halfH } };
  if (nearLeft && nearBottom) return { edge: 'bottom-left', position: { x: 0, y: halfH }, size: { width: halfW, height: halfH } };
  if (nearRight && nearBottom) return { edge: 'bottom-right', position: { x: halfW, y: halfH }, size: { width: halfW, height: halfH } };

  // Edges
  if (nearLeft) return { edge: 'left', position: { x: 0, y: 0 }, size: { width: halfW, height: workspaceHeight } };
  if (nearRight) return { edge: 'right', position: { x: halfW, y: 0 }, size: { width: halfW, height: workspaceHeight } };
  if (nearTop) return { edge: 'top', position: { x: 0, y: 0 }, size: { width: workspaceWidth, height: halfH } };
  if (nearBottom) return { edge: 'bottom', position: { x: 0, y: halfH }, size: { width: workspaceWidth, height: halfH } };

  return null;
}

export interface GridCell {
  row: number;
  col: number;
  position: { x: number; y: number };
  size: { width: number; height: number };
}

export function calculateGridPositions(
  mode: LayoutMode,
  workspaceWidth: number,
  workspaceHeight: number,
): GridCell[] {
  const config = LAYOUT_CONFIGS[mode];
  if (!config) return [];

  const { rows, cols } = config;
  const cells: GridCell[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = Math.floor(c * workspaceWidth / cols);
      const y = Math.floor(r * workspaceHeight / rows);
      const nextX = Math.floor((c + 1) * workspaceWidth / cols);
      const nextY = Math.floor((r + 1) * workspaceHeight / rows);

      cells.push({
        row: r,
        col: c,
        position: { x, y },
        size: { width: nextX - x, height: nextY - y },
      });
    }
  }

  return cells;
}

// Neighbor snap

export interface NeighborSnapResult {
  guides: Array<{ axis: 'x' | 'y'; position: number }>;
  snapX: number | null;
  snapY: number | null;
}

export function detectNeighborSnap(
  dragX: number,
  dragY: number,
  dragW: number,
  dragH: number,
  windowId: string,
  allWindows: Array<{ id: string; position: { x: number; y: number }; size: { width: number; height: number } }>,
): NeighborSnapResult {
  const guides: Array<{ axis: 'x' | 'y'; position: number }> = [];
  let snapX: number | null = null;
  let snapY: number | null = null;

  const dragRight = dragX + dragW;
  const dragBottom = dragY + dragH;

  for (const other of allWindows) {
    if (other.id === windowId) continue;

    const otherRight = other.position.x + other.size.width;
    const otherBottom = other.position.y + other.size.height;

    // X alignments
    if (Math.abs(dragX - other.position.x) < NEIGHBOR_THRESHOLD) {
      snapX = other.position.x;
      guides.push({ axis: 'x', position: other.position.x });
    } else if (Math.abs(dragRight - otherRight) < NEIGHBOR_THRESHOLD) {
      snapX = otherRight - dragW;
      guides.push({ axis: 'x', position: otherRight });
    } else if (Math.abs(dragX - otherRight) < NEIGHBOR_THRESHOLD) {
      snapX = otherRight;
      guides.push({ axis: 'x', position: otherRight });
    } else if (Math.abs(dragRight - other.position.x) < NEIGHBOR_THRESHOLD) {
      snapX = other.position.x - dragW;
      guides.push({ axis: 'x', position: other.position.x });
    }

    // Y alignments
    if (Math.abs(dragY - other.position.y) < NEIGHBOR_THRESHOLD) {
      snapY = other.position.y;
      guides.push({ axis: 'y', position: other.position.y });
    } else if (Math.abs(dragBottom - otherBottom) < NEIGHBOR_THRESHOLD) {
      snapY = otherBottom - dragH;
      guides.push({ axis: 'y', position: otherBottom });
    } else if (Math.abs(dragY - otherBottom) < NEIGHBOR_THRESHOLD) {
      snapY = otherBottom;
      guides.push({ axis: 'y', position: otherBottom });
    } else if (Math.abs(dragBottom - other.position.y) < NEIGHBOR_THRESHOLD) {
      snapY = other.position.y - dragH;
      guides.push({ axis: 'y', position: other.position.y });
    }
  }

  return { guides, snapX, snapY };
}

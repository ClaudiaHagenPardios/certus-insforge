// src/windows/useWindowResize.ts — 8-point edge/corner resize
import { useCallback, useRef } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { useTerminalStore } from '../stores/terminalStore';
import { acquireInteractionLock, releaseInteractionLock } from './types';

export type ResizeDirection = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

interface ResizeState {
  startMouseX: number;
  startMouseY: number;
  startPos: { x: number; y: number };
  startSize: { width: number; height: number };
  minWidth: number;
  minHeight: number;
}

export function useWindowResize(windowId: string) {
  const resizeState = useRef<ResizeState | null>(null);
  const rafId = useRef(0);
  // Track computed values for mouseup commit
  const currentRect = useRef({ x: 0, y: 0, w: 0, h: 0 });

  const onResizeMouseDown = useCallback((direction: ResizeDirection, e: ReactMouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!acquireInteractionLock('resizing')) return;

    const store = useTerminalStore.getState();
    const win = store.panelWindows.find((w) => w.id === windowId);
    if (!win || win.isMaximized || win.isMinimized) { releaseInteractionLock(); return; }

    // Save start values BEFORE any store updates (bringToFront changes zIndex which re-renders)
    resizeState.current = {
      startMouseX: e.clientX,
      startMouseY: e.clientY,
      startPos: { ...win.position },
      startSize: { ...win.size },
      minWidth: win.minSize.width,
      minHeight: win.minSize.height,
    };
    currentRect.current = { x: win.position.x, y: win.position.y, w: win.size.width, h: win.size.height };

    const panelEl = (e.currentTarget as HTMLElement).closest('[data-window-id]') as HTMLElement | null;

    const onMouseMove = (ev: MouseEvent) => {
      if (!resizeState.current || !panelEl) return;
      cancelAnimationFrame(rafId.current);
      rafId.current = requestAnimationFrame(() => {
        if (!resizeState.current) return;
        const dx = ev.clientX - resizeState.current.startMouseX;
        const dy = ev.clientY - resizeState.current.startMouseY;
        const { startPos, startSize, minWidth, minHeight } = resizeState.current;

        let x = startPos.x;
        let y = startPos.y;
        let w = startSize.width;
        let h = startSize.height;

        if (direction.includes('e')) w = Math.max(minWidth, startSize.width + dx);
        if (direction.includes('w')) { w = Math.max(minWidth, startSize.width - dx); x = startPos.x + startSize.width - w; }
        if (direction.includes('s')) h = Math.max(minHeight, startSize.height + dy);
        if (direction.includes('n')) { h = Math.max(minHeight, startSize.height - dy); y = startPos.y + startSize.height - h; }

        // Clamp: panel can't go above or left of canvas
        if (x < 0) { w = w + x; x = 0; }
        if (y < 0) { h = h + y; y = 0; }
        if (w < minWidth) w = minWidth;
        if (h < minHeight) h = minHeight;

        // Save computed values for mouseup
        currentRect.current = { x, y, w, h };

        // Apply to DOM directly for 60fps
        if (panelEl) {
          panelEl.style.left = `${x}px`;
          panelEl.style.top = `${y}px`;
          panelEl.style.width = `${w}px`;
          panelEl.style.height = `${h}px`;
        }
      });
    };

    const onMouseUp = () => {
      try {
        cancelAnimationFrame(rafId.current);
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
        document.body.style.cursor = '';

        // Only commit if user actually resized (moved more than 3px)
        if (!resizeState.current) return;
        const movedX = Math.abs(currentRect.current.x - resizeState.current.startPos.x);
        const movedY = Math.abs(currentRect.current.y - resizeState.current.startPos.y);
        const sizedW = Math.abs(currentRect.current.w - resizeState.current.startSize.width);
        const sizedH = Math.abs(currentRect.current.h - resizeState.current.startSize.height);
        const didResize = movedX > 3 || movedY > 3 || sizedW > 3 || sizedH > 3;

        if (didResize) {
          const { x, y, w, h } = currentRect.current;
          useTerminalStore.getState().movePanelWindow(windowId, { x, y });
          useTerminalStore.getState().resizePanelWindow(windowId, { width: w, height: h });
        }

        // Clear inline styles so React takes control
        if (panelEl) {
          panelEl.style.left = '';
          panelEl.style.top = '';
          panelEl.style.width = '';
          panelEl.style.height = '';
        }

        resizeState.current = null;
      } finally {
        releaseInteractionLock();
      }
    };

    const cursors: Record<ResizeDirection, string> = {
      n: 'n-resize', s: 's-resize', e: 'e-resize', w: 'w-resize',
      ne: 'ne-resize', nw: 'nw-resize', se: 'se-resize', sw: 'sw-resize',
    };
    document.body.style.cursor = cursors[direction];
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, [windowId]);

  return { onResizeMouseDown };
}

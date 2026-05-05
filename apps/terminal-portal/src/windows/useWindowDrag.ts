// src/windows/useWindowDrag.ts — Title bar drag with snap detection
import { useCallback, useRef } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { useTerminalStore } from '../stores/terminalStore';
import { detectEdgeSnap, detectNeighborSnap } from './snapEngine';
import type { SnapResult } from './snapEngine';
import { acquireInteractionLock, releaseInteractionLock } from './types';

export function useWindowDrag(windowId: string) {
  const startMouse = useRef({ x: 0, y: 0 });
  const startPanel = useRef({ x: 0, y: 0, w: 0, h: 0 });
  const snapRef = useRef<SnapResult | null>(null);
  const currentPos = useRef({ x: 0, y: 0 });
  const rafId = useRef(0);
  const isDragging = useRef(false);
  const panelElRef = useRef<HTMLElement | null>(null);
  const canvasRectRef = useRef<DOMRect | null>(null);

  const onChromeMouseDown = useCallback((e: ReactMouseEvent) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    if (target.closest('[data-resize-handle]')) return;

    e.preventDefault();

    const store = useTerminalStore.getState();
    const win = store.panelWindows.find((w) => w.id === windowId);
    if (!win || win.isMaximized) return;

    // Save start state but DON'T acquire lock or start dragging yet
    startMouse.current = { x: e.clientX, y: e.clientY };
    startPanel.current = { x: win.position.x, y: win.position.y, w: win.size.width, h: win.size.height };
    currentPos.current = { x: win.position.x, y: win.position.y };
    snapRef.current = null;
    isDragging.current = false;
    panelElRef.current = (e.currentTarget as HTMLElement).closest('[data-window-id]') as HTMLElement | null;

    const canvas = (e.currentTarget as HTMLElement).closest('.window-canvas') as HTMLElement | null;
    canvasRectRef.current = canvas?.getBoundingClientRect() ?? null;

    const onMouseMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startMouse.current.x;
      const dy = ev.clientY - startMouse.current.y;

      // Only start actual dragging after 5px movement
      if (!isDragging.current) {
        if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
        // NOW start dragging
        if (!acquireInteractionLock('dragging')) return;
        isDragging.current = true;
      }

      cancelAnimationFrame(rafId.current);
      rafId.current = requestAnimationFrame(() => {
        let newX = startPanel.current.x + dx;
        let newY = startPanel.current.y + dy;

        // Clamp
        if (newX < 0) newX = 0;
        if (newY < 0) newY = 0;

        // Neighbor snap
        const allWindows = useTerminalStore.getState().panelWindows;
        const neighborSnap = detectNeighborSnap(
          newX, newY, startPanel.current.w, startPanel.current.h,
          windowId, allWindows,
        );
        if (neighborSnap.snapX !== null) newX = neighborSnap.snapX;
        if (neighborSnap.snapY !== null) newY = neighborSnap.snapY;

        if (neighborSnap.guides.length > 0) {
          window.dispatchEvent(new CustomEvent('snap-guides', { detail: neighborSnap.guides }));
        } else {
          window.dispatchEvent(new CustomEvent('snap-guides', { detail: null }));
        }

        currentPos.current = { x: newX, y: newY };

        // Apply to DOM
        if (panelElRef.current) {
          panelElRef.current.style.left = `${newX}px`;
          panelElRef.current.style.top = `${newY}px`;
        }

        // Edge snap preview
        if (canvasRectRef.current) {
          const relX = ev.clientX - canvasRectRef.current.left;
          const relY = ev.clientY - canvasRectRef.current.top;
          const activeLayout = useTerminalStore.getState().activeLayout;
          snapRef.current = detectEdgeSnap(
            relX, relY,
            canvasRectRef.current.width, canvasRectRef.current.height,
            activeLayout,
          );
          window.dispatchEvent(new CustomEvent('snap-preview', { detail: snapRef.current }));
        }
      });
    };

    const onMouseUp = () => {
      try {
        cancelAnimationFrame(rafId.current);
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);

        // Only commit if we actually dragged
        if (isDragging.current) {
          const snap = snapRef.current;
          if (snap) {
            useTerminalStore.getState().movePanelWindow(windowId, snap.position);
            useTerminalStore.getState().resizePanelWindow(windowId, snap.size);
          } else {
            useTerminalStore.getState().movePanelWindow(windowId, currentPos.current);
          }
        }

        // Clear inline styles
        if (panelElRef.current) {
          panelElRef.current.style.left = '';
          panelElRef.current.style.top = '';
        }

        snapRef.current = null;
        window.dispatchEvent(new CustomEvent('snap-preview', { detail: null }));
        window.dispatchEvent(new CustomEvent('snap-guides', { detail: null }));
      } finally {
        if (isDragging.current) releaseInteractionLock();
        isDragging.current = false;
      }
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  }, [windowId]);

  return { onChromeMouseDown };
}

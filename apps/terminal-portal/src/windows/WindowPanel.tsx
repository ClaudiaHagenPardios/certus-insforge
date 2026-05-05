// src/windows/WindowPanel.tsx — Single free-floating panel renderer
// Spec: TERMINAL_WINDOW_SYSTEM_V5_CONCEPT §2-3
import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { PanelWindowState } from './types';
import { useTerminalStore } from '../stores/terminalStore';
import { PanelSlot } from '../panels/PanelSlot';
import { useWindowDrag } from './useWindowDrag';
import { useWindowResize } from './useWindowResize';
import { ResizeHandles } from './ResizeHandles';

interface WindowPanelProps {
  window: PanelWindowState;
}

export const WindowPanel = React.memo(function WindowPanel({ window: win }: WindowPanelProps) {
  const panel = useTerminalStore((s) => s.panels.find((p) => p.id === win.panelId));
  const focusedId = useTerminalStore((s) => s.focusedPanelWindowId);
  const bringToFront = useTerminalStore((s) => s.bringToFront);
  const focusPanelWindow = useTerminalStore((s) => s.focusPanelWindow);

  const restorePanelWindow = useTerminalStore((s) => s.restorePanelWindow);

  const { onChromeMouseDown } = useWindowDrag(win.id);
  const { onResizeMouseDown } = useWindowResize(win.id);

  // Peek mode state for minimized panels
  const [isPeeking, setIsPeeking] = useState(false);
  const peekTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Tile-on-drop state
  const [dropZone, setDropZone] = useState<'left' | 'right' | 'top' | 'bottom' | null>(null);

  // Clean up peek timer on unmount to prevent memory leak
  useEffect(() => {
    return () => {
      if (peekTimer.current) clearTimeout(peekTimer.current);
    };
  }, []);

  const isFocused = focusedId === win.id;

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // Don't bring to front if resize handle initiated it (resize hook handles its own bringToFront)
    const target = e.target as HTMLElement;
    if (target.closest('[data-resize-handle]')) return;
    bringToFront(win.id);
    focusPanelWindow(win.id);
  }, [win.id, bringToFront, focusPanelWindow]);

  const handleMinimizedMouseEnter = useCallback(() => {
    peekTimer.current = setTimeout(() => setIsPeeking(true), 1000);
  }, []);

  const handleMinimizedMouseLeave = useCallback(() => {
    if (peekTimer.current) clearTimeout(peekTimer.current);
    peekTimer.current = null;
    setIsPeeking(false);
  }, []);

  const handlePeekClick = useCallback((e: React.MouseEvent) => {
    if (isPeeking) {
      e.stopPropagation();
      if (peekTimer.current) clearTimeout(peekTimer.current);
      peekTimer.current = null;
      setIsPeeking(false);
      restorePanelWindow(win.id);
    }
  }, [isPeeking, restorePanelWindow, win.id]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const relX = (e.clientX - rect.left) / rect.width;
    const relY = (e.clientY - rect.top) / rect.height;

    if (relX < 0.25) setDropZone('left');
    else if (relX > 0.75) setDropZone('right');
    else if (relY < 0.25) setDropZone('top');
    else if (relY > 0.75) setDropZone('bottom');
    else setDropZone(null);
  }, []);

  const handleDragLeave = useCallback(() => {
    setDropZone(null);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    const sourceWindowId = e.dataTransfer.getData('text/plain');
    if (!sourceWindowId || sourceWindowId === win.id || !dropZone) {
      setDropZone(null);
      return;
    }
    useTerminalStore.getState().tileDropPanels(sourceWindowId, win.id, dropZone);
    setDropZone(null);
  }, [win.id, dropZone]);

  const handleDragStart = useCallback((e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', win.id);
    e.dataTransfer.effectAllowed = 'move';
  }, [win.id]);

  if (!panel) return null;

  if (win.isMinimized) {
    return (
      <div
        data-window-id={win.id}
        style={{
          position: 'absolute',
          left: win.position.x,
          top: win.position.y,
          width: win.size.width,
          height: isPeeking ? win.size.height : 28,
          zIndex: win.zIndex,
          background: '#1c1c1c',
          overflow: 'hidden',
          opacity: isPeeking ? 0.5 : 1,
          transition: 'height 150ms ease-out, opacity 150ms ease-out',
        }}
        onMouseDown={handleMouseDown}
        onClick={handlePeekClick}
        onMouseEnter={handleMinimizedMouseEnter}
        onMouseLeave={handleMinimizedMouseLeave}
      >
        <PanelSlot panel={panel} />
      </div>
    );
  }

  return (
    <div
      data-window-id={win.id}
      style={{
        position: 'absolute',
        left: win.isMaximized ? 0 : win.position.x,
        top: win.isMaximized ? 0 : win.position.y,
        width: win.isMaximized ? '100%' : win.size.width,
        height: win.isMaximized ? '100%' : win.size.height,
        zIndex: win.zIndex,
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden',
        background: '#0a0a0a',
        border: '1px solid #222',
        boxShadow: win.isDocked ? 'none' : '0 4px 16px rgba(0,0,0,0.5)',
      }}
      onMouseDown={handleMouseDown}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <PanelSlot panel={panel} onChromeMouseDown={onChromeMouseDown} onChromeDragStart={handleDragStart} />
      {dropZone && (
        <div style={{
          position: 'absolute', zIndex: 60, pointerEvents: 'none',
          background: 'rgba(247,226,2,0.2)', border: '2px solid #f7e202',
          ...(dropZone === 'left' ? { left: 0, top: 0, width: '50%', height: '100%' } :
              dropZone === 'right' ? { right: 0, top: 0, width: '50%', height: '100%' } :
              dropZone === 'top' ? { left: 0, top: 0, width: '100%', height: '50%' } :
              { left: 0, bottom: 0, width: '100%', height: '50%' }),
        }} />
      )}
      {!win.isMinimized && !win.isMaximized && (
        <ResizeHandles onResizeMouseDown={onResizeMouseDown} />
      )}
    </div>
  );
});

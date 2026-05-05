// src/keyboard/MissionControl.tsx
import { useState, useEffect, useCallback } from 'react';
import { useTerminalStore } from '../stores/terminalStore';
import { MODULE_REGISTRY } from '../modules/registry';

export function MissionControl() {
  const [isOpen, setIsOpen] = useState(false);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const panelWindows = useTerminalStore((s) => s.panelWindows);
  const panels = useTerminalStore((s) => s.panels);
  const bringToFront = useTerminalStore((s) => s.bringToFront);
  const focusPanelWindow = useTerminalStore((s) => s.focusPanelWindow);
  const closePanelWindow = useTerminalStore((s) => s.closePanelWindow);
  const createPanelWindowAction = useTerminalStore((s) => s.createPanelWindowAction);

  useEffect(() => {
    const toggle = () => setIsOpen((v) => !v);
    const close = () => setIsOpen(false);
    window.addEventListener('toggle-mission-control', toggle);
    window.addEventListener('close-all-overlays', close);
    return () => {
      window.removeEventListener('toggle-mission-control', toggle);
      window.removeEventListener('close-all-overlays', close);
    };
  }, []);

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (!isOpen) return;
    e.stopImmediatePropagation();  // Prevent KeyboardLayerManager from also handling
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIdx((i) => Math.min(i + 1, panelWindows.length));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIdx === panelWindows.length) {
        // + card selected — create new panel
        createPanelWindowAction('');
        setIsOpen(false);
      } else {
        const win = panelWindows[selectedIdx];
        if (win) {
          bringToFront(win.id);
          focusPanelWindow(win.id);
          if (win.isMinimized) {
            useTerminalStore.getState().restorePanelWindow(win.id);
          }
          setIsOpen(false);
        }
      }
    } else if (e.key === 'q' || e.key === 'Q') {
      e.preventDefault();
      const win = panelWindows[selectedIdx];
      if (win) closePanelWindow(win.id);
    } else if (e.key === 'Escape' || e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      setIsOpen(false);
    }
  }, [isOpen, panelWindows, selectedIdx, bringToFront, focusPanelWindow, closePanelWindow, createPanelWindowAction]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => { if (e.target === e.currentTarget) setIsOpen(false); }}
      style={{
      position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 200000,
      display: 'flex', flexWrap: 'wrap', alignContent: 'center', alignItems: 'center', justifyContent: 'center',
      gap: 12, padding: 40,
      maxWidth: '100%',
    }}>
      {panelWindows.map((win, i) => {
        const panel = panels.find((p) => p.id === win.panelId);
        const moduleName = panel?.moduleId ? (MODULE_REGISTRY[panel.moduleId]?.name ?? panel.moduleId) : 'Empty';
        const isSelected = i === selectedIdx;
        const accentColor = panel?.moduleId ? '#f7e202' : '#444';
        const thumbW = panelWindows.length > 6 ? 150 : 200;
        const thumbH = panelWindows.length > 6 ? 100 : 140;

        return (
          <div
            key={win.id}
            onClick={(e) => {
              e.stopPropagation();
              bringToFront(win.id);
              focusPanelWindow(win.id);
              if (win.isMinimized) {
                useTerminalStore.getState().restorePanelWindow(win.id);
              }
              setIsOpen(false);
            }}
            style={{
              width: thumbW, height: thumbH, background: '#0a0a0a',
              border: isSelected ? '2px solid #f7e202' : '1px solid #333',
              cursor: 'pointer', display: 'flex', flexDirection: 'column',
              overflow: 'hidden', position: 'relative',
              opacity: win.isMinimized ? 0.5 : 1,
            }}
          >
            <div style={{
              height: 24, background: '#1c1c1c', borderTop: `2px solid ${accentColor}`,
              display: 'flex', alignItems: 'center', padding: '0 8px',
              fontSize: 10, color: '#aaa', gap: 4,
            }}>
              <span style={{ color: '#888', fontWeight: 700 }}>[{win.panelId}]</span>
              <span style={{ fontWeight: 600, textTransform: 'uppercase' }}>{moduleName}</span>
            </div>
            <div style={{ flex: 1, background: '#0a0a0a', padding: 8, fontSize: 9, color: '#555' }}>
              {win.isMinimized ? 'MINIMIZED' : `${win.size.width}x${win.size.height}`}
            </div>
            <div style={{ position: 'absolute', bottom: 4, right: 6, fontSize: 9, color: '#444' }}>
              z{win.zIndex}
            </div>
          </div>
        );
      })}
      <div
        onClick={(e) => {
          e.stopPropagation();
          createPanelWindowAction('');
          setIsOpen(false);
        }}
        style={{
          width: panelWindows.length > 6 ? 150 : 200, height: panelWindows.length > 6 ? 100 : 140, background: '#0a0a0a',
          border: selectedIdx === panelWindows.length ? '2px solid #f7e202' : '1px solid #333',
          cursor: 'pointer',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          flexDirection: 'column', gap: 8,
        }}
      >
        <span style={{ fontSize: 24, color: '#555' }}>+</span>
        <span style={{ fontSize: 10, color: '#555' }}>New Panel</span>
      </div>
      <div style={{ position: 'fixed', bottom: 20, left: '50%', transform: 'translateX(-50%)', fontSize: 11, color: '#666', fontFamily: 'var(--term-font-mono)' }}>
        [Arrow keys Navigate] [Enter Focus] [Q Close] [Esc/M Exit]
      </div>
    </div>
  );
}

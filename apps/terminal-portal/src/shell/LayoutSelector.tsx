import { useState, useRef, useEffect } from 'react';
import { useTerminalStore } from '../stores/terminalStore';
import { applyLayoutWithAnimation } from '../windows/layoutSnap';
import type { LayoutMode } from '../types/terminal';
import { LAYOUT_CONFIGS } from '../types/terminal';
import './LayoutSelector.scss';

const LAYOUT_MODES: LayoutMode[] = ['1x1', '1x2', '2x1', '2x2', '3x1', '1x3', '2x3', '3x2'];

function LayoutIcon({ mode, isActive }: { mode: LayoutMode; isActive: boolean }) {
  const { rows, cols } = LAYOUT_CONFIGS[mode];
  const cells: React.ReactNode[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      cells.push(
        <div
          key={`${r}-${c}`}
          className="layout-icon__cell"
          style={{
            gridRow: r + 1,
            gridColumn: c + 1,
          }}
        />
      );
    }
  }
  return (
    <div
      className={`layout-icon ${isActive ? 'layout-icon--active' : ''}`}
      style={{
        display: 'grid',
        gridTemplateRows: `repeat(${rows}, 1fr)`,
        gridTemplateColumns: `repeat(${cols}, 1fr)`,
      }}
    >
      {cells}
    </div>
  );
}

export function LayoutSelector() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const activeLayout = useTerminalStore((s) => s.activeLayout);
  const storeLayout = useTerminalStore((s) => s.layout);
  // Use activeLayout if it's a valid grid mode, otherwise fall back to store layout
  const layout = (activeLayout && activeLayout !== 'free' ? activeLayout : storeLayout) as LayoutMode;

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  return (
    <div className="layout-selector" ref={ref}>
      <button
        className="layout-selector__trigger"
        onClick={() => setOpen(!open)}
        title={`Layout: ${layout}`}
      >
        <LayoutIcon mode={layout} isActive={false} />
      </button>
      {open && (
        <div className="layout-selector__dropdown">
          <div className="layout-selector__grid">
            {LAYOUT_MODES.map((mode) => (
              <button
                key={mode}
                className={`layout-selector__option ${layout === mode ? 'layout-selector__option--active' : ''}`}
                onClick={() => { applyLayoutWithAnimation(mode); setOpen(false); }}
                title={mode}
              >
                <LayoutIcon mode={mode} isActive={layout === mode} />
                <span className="layout-selector__label">{mode}</span>
              </button>
            ))}
          </div>
          <button
            style={{
              width: '100%', padding: '6px 0', marginTop: 4,
              background: 'transparent', border: '1px solid #333',
              color: '#f7e202', fontFamily: 'var(--term-font-mono)',
              fontSize: 9, fontWeight: 600, cursor: 'pointer',
              textTransform: 'uppercase', letterSpacing: '0.1em',
            }}
            onClick={() => {
              // Dock mode: snap panels to their current positions with zero gaps
              const canvas = document.querySelector('.window-canvas') as HTMLElement | null;
              if (!canvas) return;
              const store = useTerminalStore.getState();
              const w = canvas.offsetWidth;
              const h = canvas.offsetHeight;
              // Keep current panel arrangement but remove gaps
              // Sort panels by position (top-left first)
              const sorted = [...store.panelWindows]
                .filter((p) => !p.isMinimized)
                .sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);
              if (sorted.length === 0) return;
              // Find how many "rows" and "cols" based on current positions
              const uniqueYs = [...new Set(sorted.map((p) => Math.round(p.position.y / 50) * 50))].sort((a, b) => a - b);
              const rows = uniqueYs.length || 1;
              const rowHeight = Math.floor(h / rows);
              const docked = store.panelWindows.map((pw) => {
                if (pw.isMinimized) return pw;
                const rowIdx = uniqueYs.findIndex((y) => Math.abs(y - Math.round(pw.position.y / 50) * 50) < 60);
                const row = rowIdx >= 0 ? rowIdx : 0;
                const panelsInRow = sorted.filter((p) => {
                  const pRow = uniqueYs.findIndex((y) => Math.abs(y - Math.round(p.position.y / 50) * 50) < 60);
                  return pRow === row;
                });
                const colIdx = panelsInRow.findIndex((p) => p.id === pw.id);
                const cols = panelsInRow.length || 1;
                const colWidth = Math.floor(w / cols);
                return {
                  ...pw,
                  position: { x: colIdx * colWidth, y: row * rowHeight },
                  size: { width: colWidth, height: rowHeight },
                  isDocked: true,
                };
              });
              useTerminalStore.setState({ panelWindows: docked });
              setOpen(false);
            }}
            title="Dock: snap all panels to grid with zero gaps, keeping current arrangement"
          >
            DOCK
          </button>
        </div>
      )}
    </div>
  );
}

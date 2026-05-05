import { useState, useCallback } from 'react';
import type { FunctionBarConfig, WidgetConfig } from './types';
import { getWidget } from './widgetRegistry';
import { WidgetRow } from './WidgetRow';
import { useTopBarStore } from './topbarStore';
import { useTerminalStore } from '../../stores/terminalStore';
import './ModularTopBar.scss';
import './widgets/widgets.scss';

function RenderWidget({ config }: { config: WidgetConfig }) {
  const entry = getWidget(config.type);
  if (!entry) return null;
  const Component = entry.component;
  return <Component config={config} />;
}

function FunctionBarRow({ config }: { config: FunctionBarConfig }) {
  return (
    <div className="function-bar-row" style={{ height: config.height, minHeight: config.height }}>
      <div className="function-bar-row__amber" style={{ background: config.amber.background }}>
        {config.amber.widgets.map((w) => <RenderWidget key={w.id} config={w} />)}
      </div>
      <div className="function-bar-row__red" style={{ background: config.red.background }}>
        {config.red.widgets.map((w) => <RenderWidget key={w.id} config={w} />)}
      </div>
    </div>
  );
}

function openEditorPanel() {
  const store = useTerminalStore.getState();
  const existing = store.panelWindows.find((w) => {
    const p = store.panels.find((panel) => panel.id === w.panelId);
    return p?.moduleId === 'topbar-editor';
  });
  if (existing) {
    store.bringToFront(existing.id);
    store.focusPanelWindow(existing.id);
  } else {
    store.createPanelWindowAction('topbar-editor');
  }
}

export function ModularTopBar() {
  const config = useTopBarStore((s) => s.config);
  const [systemRow, contextRow, functionRow] = config.rows;

  const [ctxMenu, setCtxMenu] = useState<{ x: number; y: number } | null>(null);

  const handleContextMenu = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    setCtxMenu({ x: e.clientX, y: e.clientY });
  }, []);

  const handleCtxClick = useCallback(() => {
    setCtxMenu(null);
    openEditorPanel();
  }, []);

  return (
    <div className="modular-topbar" onContextMenu={handleContextMenu}>
      <WidgetRow config={systemRow} />
      <WidgetRow config={contextRow} />
      <FunctionBarRow config={functionRow} />

      {/* Context Menu */}
      {ctxMenu && (
        <>
          <div className="modular-topbar__ctx-overlay" onClick={() => setCtxMenu(null)} />
          <div className="modular-topbar__ctx-menu" style={{ left: ctxMenu.x, top: ctxMenu.y }}>
            <button className="modular-topbar__ctx-item" onClick={handleCtxClick}>
              Customize TopBar...
            </button>
          </div>
        </>
      )}
    </div>
  );
}
